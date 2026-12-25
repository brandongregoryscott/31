import { last } from "lodash-es";
import type { Card } from "./card";
import type {
    DrawnCard,
    GameEvent,
    GamePhase,
    GameSettings,
    GameState,
    RoundResult,
    TurnStage,
} from "./game-state";

type PlayerView = {
    chips: number;
    eliminated: boolean;
    handSize: number;
    id: string;
    name: string;
};

type GameView = {
    currentPlayerId: string;
    dealerId: string;
    deckSize: number;
    discardSize: number;
    discardTop?: Card;
    drawn?: DrawnCard;
    hand: Card[];
    knockerId?: string;
    lastRoundResult?: RoundResult;
    phase: GamePhase;
    players: PlayerView[];
    round: number;
    settings: GameSettings;
    turnStage: TurnStage;
    viewerId: string;
    winnerIds: string[];
};

type HiddenRoundStartedEvent = {
    dealerId: string;
    discardTop: Card;
    firstPlayerId: string;
    hand: Card[];
    handSizes: Record<string, number>;
    round: number;
    type: "roundStarted";
};

type HiddenDrewFromDeckEvent = {
    card?: Card;
    playerId: string;
    type: "drewFromDeck";
};

type EventView =
    | Exclude<GameEvent, { type: "drewFromDeck" | "roundStarted" }>
    | HiddenDrewFromDeckEvent
    | HiddenRoundStartedEvent;

const projectView = (state: GameState, viewerId: string): GameView => {
    const viewer = state.players.find((player) => player.id === viewerId);
    const isViewersTurn =
        state.players[state.currentPlayerIndex]?.id === viewerId;

    return {
        currentPlayerId: state.players[state.currentPlayerIndex]?.id ?? "",
        dealerId: state.players[state.dealerIndex]?.id ?? "",
        deckSize: state.deck.length,
        discardSize: state.discard.length,
        discardTop: last(state.discard),
        drawn: isViewersTurn ? state.drawn : undefined,
        hand: viewer === undefined ? [] : [...viewer.hand],
        knockerId: state.knockerId,
        lastRoundResult: state.lastRoundResult,
        phase: state.phase,
        players: state.players.map((player) => ({
            chips: player.chips,
            eliminated: player.eliminated,
            handSize: player.hand.length,
            id: player.id,
            name: player.name,
        })),
        round: state.round,
        settings: state.settings,
        turnStage: state.turnStage,
        viewerId,
        winnerIds: state.winnerIds,
    };
};

const projectEvent = (event: GameEvent, viewerId: string): EventView => {
    if (event.type === "roundStarted") {
        const { hands, ...rest } = event;

        return {
            ...rest,
            hand: hands[viewerId] ?? [],
            handSizes: Object.fromEntries(
                Object.entries(hands).map(([playerId, hand]) => [
                    playerId,
                    hand.length,
                ])
            ),
        };
    }

    if (event.type === "drewFromDeck" && event.playerId !== viewerId) {
        return { playerId: event.playerId, type: event.type };
    }

    return event;
};

export type { EventView, GameView, PlayerView };
export { projectEvent, projectView };
