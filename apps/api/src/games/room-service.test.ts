import type { CreateGameRequest } from "@31/protocol";
import { first } from "lodash-es";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoomNotifier } from "./room-publisher";
import { testConfig } from "../test-utils";
import { InMemoryGameStore } from "./game-store";
import { RoomService } from "./room-service";

const HOST: CreateGameRequest = { name: "Alice", password: "secret" };

const OPEN_HOST: CreateGameRequest = { name: "Alice" };

const IP = "203.0.113.1";

describe("RoomService", () => {
    let notifier: RoomNotifier;
    let store: InMemoryGameStore;
    let service: RoomService;

    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
        notifier = {
            roomChanged: vi.fn(),
            roomDeleted: vi.fn(),
            seatRemoved: vi.fn(),
        };
        store = new InMemoryGameStore();
        service = new RoomService(testConfig(), store, notifier);
    });

    afterEach(() => {
        service.dispose();
        vi.useRealTimers();
    });

    describe("create", () => {
        it("creates a lobby with the host seated", async () => {
            const result = await createRoom(service);

            expect(service.room(result.code)).toMatchObject({
                hostId: result.playerId,
                seats: [{ id: result.playerId, name: "Alice" }],
                settings: { startingChips: 3, turnTimerSeconds: 60 },
                status: "lobby",
            });
        });

        it("never stores the password or token in plain text", async () => {
            const { code, token } = await createRoom(service);

            const result = JSON.stringify(service.room(code));

            expect(result).not.toContain("secret");
            expect(result).not.toContain(token);
        });

        it("creates an open room without a password", async () => {
            const { code } = await createRoom(service, OPEN_HOST);

            const result = service.room(code);

            expect(result?.passwordHash).toBeNull();
            expect(service.summary(code)?.passwordRequired).toBe(false);
        });

        it("rate limits creation per IP", async () => {
            for (let attempt = 0; attempt < 5; attempt++) {
                await service.create(HOST, IP);
            }

            const result = await service.create(HOST, IP);

            expect(result).toEqual({ error: "rateLimited", ok: false });
        });

        it("refuses new rooms when the server is full", async () => {
            const full = new RoomService(
                testConfig({ maxRooms: 1 }),
                store,
                notifier
            );

            await full.create(HOST, IP);

            const result = await full.create(HOST, "203.0.113.2");

            expect(result).toEqual({ error: "serverFull", ok: false });
        });
    });

    describe("join", () => {
        it("seats a player with the right password", async () => {
            const { code } = await createRoom(service);

            const result = await service.join(
                code,
                { name: "Bob", password: "secret" },
                IP
            );

            expect(result.ok).toBe(true);
            expect(service.summary(code)?.playerCount).toBe(2);
        });

        it("rejects a wrong password", async () => {
            const { code } = await createRoom(service);

            const result = await service.join(
                code,
                { name: "Bob", password: "wrong" },
                IP
            );

            expect(result).toEqual({ error: "wrongPassword", ok: false });
        });

        it("locks out an IP after too many wrong passwords", async () => {
            const { code } = await createRoom(service);

            for (let attempt = 0; attempt < 10; attempt++) {
                await service.join(code, { name: "Bob", password: "nope" }, IP);
            }

            const result = await service.join(
                code,
                { name: "Bob", password: "secret" },
                IP
            );

            expect(result).toEqual({ error: "rateLimited", ok: false });
        });

        it("rejects a missing password for a protected room", async () => {
            const { code } = await createRoom(service);

            const result = await service.join(code, { name: "Bob" }, IP);

            expect(result).toEqual({ error: "wrongPassword", ok: false });
        });

        it("seats a player in an open room without a password", async () => {
            const { code } = await createRoom(service, OPEN_HOST);

            const result = await service.join(code, { name: "Bob" }, IP);

            expect(result.ok).toBe(true);
            expect(service.summary(code)?.playerCount).toBe(2);
        });

        it("ignores a password supplied for an open room", async () => {
            const { code } = await createRoom(service, OPEN_HOST);

            const result = await service.join(
                code,
                { name: "Bob", password: "whatever" },
                IP
            );

            expect(result.ok).toBe(true);
        });

        it("rate limits repeated joins to an open room per IP", async () => {
            const { code } = await createRoom(service, OPEN_HOST);

            for (let attempt = 0; attempt < 10; attempt++) {
                await service.join(code, { name: "Alice" }, IP);
            }

            const result = await service.join(code, { name: "Bob" }, IP);

            expect(result).toEqual({ error: "rateLimited", ok: false });
        });

        it("rejects a duplicate name regardless of case", async () => {
            const { code } = await createRoom(service);

            const result = await service.join(
                code,
                { name: "alice", password: "secret" },
                IP
            );

            expect(result).toEqual({ error: "nameTaken", ok: false });
        });

        it("rejects players once the game has started", async () => {
            const { code, playerId } = await startedRoom(service);

            const result = await service.join(
                code,
                { name: "Dan", password: "secret" },
                IP
            );

            expect(playerId).toBeDefined();
            expect(result).toEqual({ error: "gameInProgress", ok: false });
        });

        it("rejects players when the table is full", async () => {
            const { code } = await createRoom(service);

            for (let attempt = 1; attempt < 8; attempt++) {
                await service.join(
                    code,
                    { name: `P${attempt}`, password: "secret" },
                    IP
                );
            }

            const result = await service.join(
                code,
                { name: "Extra", password: "secret" },
                IP
            );

            expect(result).toEqual({ error: "gameFull", ok: false });
        });
    });

    describe("authenticate", () => {
        it("maps a seat token to its player", async () => {
            const { code, playerId, token } = await createRoom(service);

            const result = service.authenticate(code, token);

            expect(result).toBe(playerId);
        });

        it("rejects unknown tokens", async () => {
            const { code } = await createRoom(service);

            const result = service.authenticate(code, "forged");

            expect(result).toBeUndefined();
        });
    });

    describe("host controls", () => {
        it("only lets the host start the game", async () => {
            const { code } = await createRoom(service);
            const bob = await joinRoom(service, code, "Bob");

            const result = service.startGame(code, bob.playerId);

            expect(result).toEqual({ error: "notHost", ok: false });
        });

        it("needs at least two players to start", async () => {
            const { code, playerId } = await createRoom(service);

            const result = service.startGame(code, playerId);

            expect(result).toEqual({ error: "notEnoughPlayers", ok: false });
        });

        it("kicks a player and tells their sockets", async () => {
            const { code, playerId } = await createRoom(service);
            const bob = await joinRoom(service, code, "Bob");

            service.kick(code, playerId, bob.playerId);

            expect(service.summary(code)?.playerCount).toBe(1);
            expect(notifier.seatRemoved).toHaveBeenCalledWith(
                code,
                bob.playerId,
                "kicked"
            );
        });

        it("passes the host role on when the host leaves", async () => {
            const { code, playerId } = await createRoom(service);
            const bob = await joinRoom(service, code, "Bob");

            service.leave(code, playerId);

            expect(service.room(code)?.hostId).toBe(bob.playerId);
        });

        it("deletes the lobby when the last player leaves", async () => {
            const { code, playerId } = await createRoom(service);

            service.leave(code, playerId);

            expect(service.room(code)).toBeUndefined();
            expect(notifier.roomDeleted).toHaveBeenCalledWith(code);
        });

        it("updates settings in the lobby", async () => {
            const { code, playerId } = await createRoom(service);

            service.updateSettings(code, playerId, {
                startingChips: 5,
                turnTimerSeconds: null,
            });

            expect(service.room(code)?.settings).toEqual({
                startingChips: 5,
                turnTimerSeconds: null,
            });
        });
    });

    describe("playing", () => {
        it("deals a game when the host starts", async () => {
            const { code } = await startedRoom(service);

            const result = service.room(code);

            expect(result?.status).toBe("playing");
            expect(result?.game?.players).toHaveLength(2);
            expect(notifier.roomChanged).toHaveBeenLastCalledWith(
                expect.objectContaining({ code }),
                expect.arrayContaining([
                    expect.objectContaining({ type: "roundStarted" }),
                ])
            );
        });

        it("rejects actions out of turn", async () => {
            const { code } = await startedRoom(service);
            const waitingId = waitingPlayerId(service, code);

            const result = service.act(code, waitingId, {
                type: "drawFromDeck",
            });

            expect(result).toEqual({ error: "notYourTurn", ok: false });
        });

        it("auto-plays the turn when the timer runs out", async () => {
            const { code } = await startedRoom(service);
            const before = service.room(code);

            vi.advanceTimersByTime(60_000);

            const result = service.room(code);

            expect(result?.game?.currentPlayerIndex).not.toBe(
                before?.game?.currentPlayerIndex
            );
            expect(result?.seq).toBeGreaterThan(before?.seq ?? 0);
        });

        it("keeps the deadline when a player draws mid-turn", async () => {
            const { code } = await startedRoom(service);
            const deadline = service.room(code)?.turnDeadline;

            service.act(code, currentPlayerId(service, code), {
                type: "drawFromDeck",
            });

            expect(service.room(code)?.turnDeadline).toBe(deadline);
        });

        it("has no turn timer when the host turns it off", async () => {
            const { code } = await startedRoom(service, null);

            vi.advanceTimersByTime(10 * 60_000);

            expect(service.room(code)?.turnDeadline).toBeUndefined();
            expect(service.room(code)?.game?.turnStage).toBe("draw");
        });

        it("starts the next round after showing results", async () => {
            const { code } = await startedRoom(service, null);

            knockAround(service, code);

            const roundOver = service.room(code);

            vi.advanceTimersByTime(8000);

            const result = service.room(code);

            expect(roundOver?.game?.phase).toBe("roundOver");
            expect(roundOver?.nextRoundAt).toBeDefined();
            expect(result?.status).toBe("playing");
            expect(result?.game?.round).toBe(2);
        });
    });

    describe("rematch", () => {
        it("opens a rematch window when the game ends", async () => {
            const { code } = await finishedRoom(service);

            const result = service.room(code);

            expect(result?.status).toBe("finished");
            expect(result?.rematchAt).toBe(Date.now() + 90_000);
            expect(result?.rematchIds).toEqual([]);
        });

        it("starts right away once everyone opts in", async () => {
            const { code, playerIds } = await finishedRoom(service);

            for (const playerId of playerIds) {
                service.rematch(code, playerId);
            }

            const result = service.room(code);

            expect(result?.status).toBe("playing");
            expect(result?.game?.round).toBe(1);
            expect(result?.game?.players).toHaveLength(3);
            expect(result?.rematchAt).toBeUndefined();
            expect(result?.finishedAt).toBeUndefined();
        });

        it("waits while some players haven't opted in", async () => {
            const { code, playerIds } = await finishedRoom(service);

            service.rematch(code, first(playerIds) ?? "");
            service.rematch(code, playerIds[1] ?? "");

            expect(service.room(code)?.status).toBe("finished");
            expect(service.room(code)?.rematchIds).toEqual(
                playerIds.slice(0, 2)
            );
        });

        it("starts with the players who opted in when time runs out", async () => {
            const { code, playerIds } = await finishedRoom(service);
            const [hostId = "", bobId = "", carolId = ""] = playerIds;

            service.rematch(code, bobId);
            service.rematch(code, carolId);

            vi.advanceTimersByTime(90_000);

            const result = service.room(code);

            expect(result?.status).toBe("playing");

            expect(result?.seats.map((seat) => seat.id)).toEqual([
                bobId,
                carolId,
            ]);

            expect(result?.hostId).toBe(bobId);
            expect(notifier.seatRemoved).toHaveBeenCalledWith(
                code,
                hostId,
                "rematchMissed"
            );
        });

        it("closes the window when too few players opt in", async () => {
            const { code, playerIds } = await finishedRoom(service);

            service.rematch(code, first(playerIds) ?? "");

            vi.advanceTimersByTime(90_000);

            const result = service.room(code);

            expect(result?.status).toBe("finished");
            expect(result?.rematchAt).toBeUndefined();
            expect(service.rematch(code, playerIds[1] ?? "")).toEqual({
                error: "wrongStatus",
                ok: false,
            });
        });

        it("starts when the only holdout leaves", async () => {
            const { code, playerIds } = await finishedRoom(service);
            const [hostId = "", bobId = "", carolId = ""] = playerIds;

            service.rematch(code, bobId);
            service.rematch(code, carolId);

            service.leave(code, hostId);

            expect(service.room(code)?.status).toBe("playing");
            expect(service.room(code)?.game?.players).toHaveLength(2);
        });

        it("rejects opting in while the game is still going", async () => {
            const { code, playerId } = await startedRoom(service);

            const result = service.rematch(code, playerId);

            expect(result).toEqual({ error: "wrongStatus", ok: false });
        });
    });

    describe("bots", () => {
        it("seats bots in the lobby", async () => {
            const { code, playerId } = await createRoom(service);

            const result = service.addBots(code, playerId, 3);

            expect(result).toEqual({ ok: true, value: undefined });
            expect(service.room(code)?.seats).toMatchObject([
                { name: "Alice" },
                { bot: true, name: "Bartholomew" },
                { bot: true, name: "Cy" },
                { bot: true, name: "Evangeline" },
            ]);
        });

        it("only fills the open seats", async () => {
            const { code, playerId } = await createRoom(service);

            service.addBots(code, playerId, 5);

            service.addBots(code, playerId, 5);

            const result = service.addBots(code, playerId, 1);

            expect(service.room(code)?.seats).toHaveLength(8);
            expect(result).toEqual({ error: "tableFull", ok: false });
        });

        it("skips names players already have", async () => {
            const { code, playerId } = await createRoom(service, {
                name: "cy",
                password: "secret",
            });

            service.addBots(code, playerId, 2);

            expect(service.room(code)?.seats.map((seat) => seat.name)).toEqual([
                "cy",
                "Bartholomew",
                "Evangeline",
            ]);
        });

        it("only lets the host add bots", async () => {
            const { code } = await createRoom(service);
            const bob = await joinRoom(service, code, "Bob");

            const result = service.addBots(code, bob.playerId, 1);

            expect(result).toEqual({ error: "notHost", ok: false });
        });

        it("plays a whole game against bots", async () => {
            const { code, playerId } = await botRoom(service, 3);

            playAgainstBots(service, code, playerId);

            expect(service.room(code)?.game?.phase).toBe("gameOver");
        });

        it("doesn't count bot moves as activity", async () => {
            const { code, playerId } = await botRoom(service, 1);

            service.act(code, playerId, { type: "knock" });

            const knockedAt = service.room(code)?.lastActivityAt;

            vi.advanceTimersByTime(5000);

            const result = service.room(code);

            expect(result?.game?.phase).not.toBe("playing");
            expect(result?.lastActivityAt).toBe(knockedAt);
        });

        it("opts bots in to a rematch", async () => {
            const { code, playerId } = await botRoom(service, 2);

            playAgainstBots(service, code, playerId);

            const finished = service.room(code);

            service.rematch(code, playerId);

            expect(finished?.rematchIds).toHaveLength(2);
            expect(service.room(code)?.status).toBe("playing");
        });

        it("doesn't start a rematch with only bots", async () => {
            const { code, playerId } = await botRoom(service, 2);

            playAgainstBots(service, code, playerId);
            vi.advanceTimersByTime(90_000);

            expect(service.room(code)?.status).toBe("finished");
            expect(service.room(code)?.rematchAt).toBeUndefined();
        });

        it("closes the lobby when the last person leaves", async () => {
            const { code, playerId } = await createRoom(service);

            service.addBots(code, playerId, 2);

            service.leave(code, playerId);

            expect(service.room(code)).toBeUndefined();
        });
    });

    describe("sweep", () => {
        it("deletes lobbies that never start", async () => {
            const { code } = await createRoom(service);

            service.sweep(Date.now() + 30 * 60_000);

            expect(service.room(code)).toBeUndefined();
        });

        it("closes idle games", async () => {
            const { code } = await startedRoom(service, null);

            service.sweep(Date.now() + 15 * 60_000);

            expect(service.room(code)).toMatchObject({
                closeReason: "idle",
                status: "finished",
            });
        });

        it("closes games that run too long", async () => {
            const { code } = await startedRoom(service);

            service.sweep(Date.now() + 3 * 60 * 60_000);

            expect(service.room(code)?.closeReason).toBe("gameTooLong");
        });

        it("purges finished games after the results window", async () => {
            const { code } = await startedRoom(service, null);
            const now = Date.now();

            service.sweep(now + 15 * 60_000);

            service.sweep(now + 26 * 60_000);

            expect(service.room(code)).toBeUndefined();
        });
    });
});

const MAX_TEST_TURNS = 1000;

const createRoom = async (
    service: RoomService,
    request: CreateGameRequest = HOST
) => {
    const result = await service.create(request, IP);

    if (!result.ok) {
        throw new Error(result.error);
    }

    return result.value;
};

const joinRoom = async (service: RoomService, code: string, name: string) => {
    const result = await service.join(code, { name, password: "secret" }, IP);

    if (!result.ok) {
        throw new Error(result.error);
    }

    return result.value;
};

const startedRoom = async (
    service: RoomService,
    turnTimerSeconds: null | number = 60
) => {
    const host = await createRoom(service);

    await joinRoom(service, host.code, "Bob");
    service.updateSettings(host.code, host.playerId, {
        startingChips: 3,
        turnTimerSeconds,
    });
    service.startGame(host.code, host.playerId);

    return host;
};

const botRoom = async (service: RoomService, bots: number) => {
    const host = await createRoom(service);

    service.addBots(host.code, host.playerId, bots);
    service.updateSettings(host.code, host.playerId, {
        startingChips: 1,
        turnTimerSeconds: null,
    });
    service.startGame(host.code, host.playerId);

    return host;
};

const playAgainstBots = (
    service: RoomService,
    code: string,
    playerId: string
) => {
    for (let turn = 0; turn < MAX_TEST_TURNS; turn++) {
        if (service.room(code)?.status !== "playing") {
            return;
        }

        if (
            service.room(code)?.game?.phase === "playing" &&
            currentPlayerId(service, code) === playerId
        ) {
            playTurn(service, code);
        } else {
            vi.advanceTimersByTime(1000);
        }
    }

    throw new Error("The game didn't finish");
};

const finishedRoom = async (service: RoomService) => {
    const host = await createRoom(service);

    await joinRoom(service, host.code, "Bob");
    await joinRoom(service, host.code, "Carol");
    service.updateSettings(host.code, host.playerId, {
        startingChips: 1,
        turnTimerSeconds: null,
    });
    service.startGame(host.code, host.playerId);

    while (service.room(host.code)?.status === "playing") {
        if (service.room(host.code)?.game?.phase === "roundOver") {
            vi.advanceTimersByTime(8000);
        } else {
            playTurn(service, host.code);
        }
    }

    const playerIds =
        service.room(host.code)?.seats.map((seat) => seat.id) ?? [];

    return { ...host, playerIds };
};

const currentPlayerId = (service: RoomService, code: string): string => {
    const game = service.room(code)?.game;

    return game?.players[game.currentPlayerIndex]?.id ?? "";
};

const waitingPlayerId = (service: RoomService, code: string): string => {
    const game = service.room(code)?.game;

    return (
        game?.players.find(
            (_player, index) => index !== game.currentPlayerIndex
        )?.id ?? ""
    );
};

const playTurn = (service: RoomService, code: string) => {
    const playerId = currentPlayerId(service, code);

    if (service.room(code)?.game?.knockerId === undefined) {
        service.act(code, playerId, { type: "knock" });

        return;
    }

    service.act(code, playerId, { type: "drawFromDeck" });

    const drawn = service.room(code)?.game?.drawn?.cardId ?? "";

    service.act(code, playerId, { cardId: drawn, type: "discard" });
};

const knockAround = (service: RoomService, code: string) => {
    if (service.room(code)?.game?.phase !== "playing") {
        return;
    }

    service.act(code, currentPlayerId(service, code), { type: "knock" });

    const playerId = currentPlayerId(service, code);

    service.act(code, playerId, { type: "drawFromDeck" });

    const drawn = service.room(code)?.game?.drawn?.cardId ?? "";

    service.act(code, playerId, { cardId: drawn, type: "discard" });
};
