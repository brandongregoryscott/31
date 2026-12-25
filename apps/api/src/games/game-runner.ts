import type { GameState, Transition } from "@31/engine";
import {
    applyAction,
    chooseBotAction,
    createGame,
    MIN_PLAYERS,
    projectView,
    startNextRound,
} from "@31/engine";
import type { ServerConfig } from "../config/server-config";
import type { GameStore, Room } from "./game-store";
import type { RoomPublisher } from "./room-publisher";
import { Secrets } from "./secrets";

type GameRunnerConfig = Pick<ServerConfig, "rematchMs" | "roundResultsMs">;

const BOT_THINK_MS = 900;

// Moves started games along: turn timers, bot turns, new rounds and rematches.
class GameRunner {
    readonly #botTimers = new Map<string, NodeJS.Timeout>();

    readonly #config: GameRunnerConfig;

    readonly #publisher: RoomPublisher;

    readonly #store: GameStore;

    readonly #timers = new Map<string, NodeJS.Timeout>();

    constructor(
        config: GameRunnerConfig,
        store: GameStore,
        publisher: RoomPublisher
    ) {
        this.#config = config;
        this.#store = store;
        this.#publisher = publisher;
    }

    clear(code: string) {
        clearTimeout(this.#timers.get(code));
        this.#timers.delete(code);
        clearTimeout(this.#botTimers.get(code));
        this.#botTimers.delete(code);
    }

    commit(room: Room, transition: Transition) {
        const previous = room.game;
        const { state } = transition;
        const now = Date.now();

        room.game = state;
        room.nextRoundAt = undefined;

        if (state.phase === "gameOver") {
            room.status = "finished";
            room.finishedAt = now;
            room.turnDeadline = undefined;
            room.rematchAt = now + this.#config.rematchMs;
            room.rematchIds = room.seats
                .filter((seat) => seat.bot === true)
                .map((seat) => seat.id);

            this.#schedule(room.code, this.#config.rematchMs, () =>
                this.#expireRematch(room.code)
            );
        } else if (state.phase === "roundOver") {
            room.turnDeadline = undefined;
            room.nextRoundAt = now + this.#config.roundResultsMs;

            this.#schedule(room.code, this.#config.roundResultsMs, () =>
                this.#startNextRound(room.code)
            );
        } else if (room.settings.turnTimerSeconds === null) {
            this.clear(room.code);
            room.turnDeadline = undefined;
        } else if (
            previous === undefined ||
            !isSameTurn(previous, state) ||
            room.turnDeadline === undefined
        ) {
            const delayMs = room.settings.turnTimerSeconds * 1000;
            const deadline = now + delayMs;

            room.turnDeadline = deadline;

            this.#schedule(room.code, delayMs, () =>
                this.#timeOutTurn(room.code, deadline)
            );
        }

        this.#publisher.publish(room, transition.events);
        this.#scheduleBotTurn(room);
    }

    dispose() {
        for (const timer of [
            ...this.#timers.values(),
            ...this.#botTimers.values(),
        ]) {
            clearTimeout(timer);
        }

        this.#timers.clear();
        this.#botTimers.clear();
    }

    start(room: Room) {
        const now = Date.now();
        const transition = createGame(
            { startingChips: room.settings.startingChips },
            room.seats.map((seat) => ({ id: seat.id, name: seat.name })),
            Secrets.generateSeed()
        );

        room.status = "playing";
        room.startedAt = now;
        room.lastActivityAt = now;
        this.commit(room, transition);
    }

    updateRematch(room: Room) {
        const rematchIds = room.rematchIds ?? [];

        if (
            canRematch(room) &&
            room.seats.every((seat) => rematchIds.includes(seat.id))
        ) {
            this.#startRematch(room);
        } else {
            this.#publisher.publish(room);
        }
    }

    #expireRematch(code: string) {
        const room = this.#store.get(code);

        if (room?.status !== "finished" || room.rematchIds === undefined) {
            return;
        }

        if (canRematch(room)) {
            this.#startRematch(room);

            return;
        }

        room.rematchAt = undefined;
        room.rematchIds = undefined;
        this.#publisher.publish(room);
    }

    #playBotTurn(code: string) {
        const room = this.#store.get(code);
        const game = room?.game;

        if (room?.status !== "playing" || game === undefined) {
            return;
        }

        const playerId = game.players[game.currentPlayerIndex]?.id ?? "";
        const action = chooseBotAction(projectView(game, playerId));

        if (action === undefined) {
            return;
        }

        // Bot moves don't count as activity, so a table left to bots still
        // closes when idle
        const result = applyAction(game, playerId, action);

        if (result.ok) {
            this.commit(room, result);
        }
    }

    #schedule(code: string, delayMs: number, callback: () => void) {
        this.clear(code);
        this.#timers.set(
            code,
            setTimeout(() => {
                this.#timers.delete(code);
                callback();
            }, delayMs)
        );
    }

    #scheduleBotTurn(room: Room) {
        const { game } = room;
        const current = game?.players[game.currentPlayerIndex];
        const isBotTurn =
            room.status === "playing" &&
            game?.phase === "playing" &&
            room.seats.some(
                (seat) => seat.id === current?.id && seat.bot === true
            );

        clearTimeout(this.#botTimers.get(room.code));
        this.#botTimers.delete(room.code);

        if (!isBotTurn) {
            return;
        }

        this.#botTimers.set(
            room.code,
            setTimeout(() => {
                this.#botTimers.delete(room.code);
                this.#playBotTurn(room.code);
            }, BOT_THINK_MS)
        );
    }

    #startNextRound(code: string) {
        const room = this.#store.get(code);

        if (room?.status !== "playing" || room.game === undefined) {
            return;
        }

        const result = startNextRound(room.game);

        if (result.ok) {
            this.commit(room, result);
        }
    }

    #startRematch(room: Room) {
        const rematchIds = new Set(room.rematchIds);
        const missed = room.seats.filter((seat) => !rematchIds.has(seat.id));

        room.seats = room.seats.filter((seat) => rematchIds.has(seat.id));

        if (!rematchIds.has(room.hostId)) {
            room.hostId =
                room.seats.find((seat) => seat.bot !== true)?.id ?? room.hostId;
        }

        room.closeReason = undefined;
        room.finishedAt = undefined;
        room.rematchAt = undefined;
        room.rematchIds = undefined;

        for (const seat of missed) {
            this.#publisher.seatRemoved(room.code, seat.id, "rematchMissed");
        }

        this.start(room);
    }

    #timeOutTurn(code: string, deadline: number) {
        const room = this.#store.get(code);

        if (
            room?.status !== "playing" ||
            room.game === undefined ||
            room.turnDeadline !== deadline
        ) {
            return;
        }

        const playerId =
            room.game.players[room.game.currentPlayerIndex]?.id ?? "";
        const result = applyAction(room.game, playerId, { type: "timeout" });

        if (result.ok) {
            this.commit(room, result);
        }
    }
}

const canRematch = (room: Room): boolean => {
    const rematchIds = new Set(room.rematchIds);
    const players = room.seats.filter((seat) => rematchIds.has(seat.id));

    return (
        players.length >= MIN_PLAYERS &&
        players.some((seat) => seat.bot !== true)
    );
};

const isSameTurn = (previous: GameState, next: GameState): boolean =>
    previous.phase === "playing" &&
    previous.round === next.round &&
    previous.currentPlayerIndex === next.currentPlayerIndex;

export type { GameRunnerConfig };
export { GameRunner };
