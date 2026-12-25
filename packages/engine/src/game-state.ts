import type { Card } from "./card";

type PlayerConfig = {
    id: string;
    name: string;
};

type GameSettings = {
    startingChips: number;
};

type PlayerState = {
    chips: number;
    eliminated: boolean;
    hand: Card[];
    id: string;
    name: string;
};

type DrawSource = "deck" | "discard";

type DrawnCard = {
    cardId: string;
    source: DrawSource;
};

type TurnStage = "discard" | "draw";

type GamePhase = "gameOver" | "playing" | "roundOver";

type RoundEndReason = "knock" | "thirtyOne";

type RoundResult = {
    chipChanges: Record<string, number>;
    hands: Record<string, Card[]>;
    knockerId?: string;
    reason: RoundEndReason;
    scores: Record<string, number>;
    thirtyOnePlayerIds: string[];
};

type GameState = {
    currentPlayerIndex: number;
    dealerIndex: number;
    deck: Card[];
    discard: Card[];
    drawn?: DrawnCard;
    knockerId?: string;
    lastRoundResult?: RoundResult;
    phase: GamePhase;
    players: PlayerState[];
    rngState: number;
    round: number;
    settings: GameSettings;
    turnStage: TurnStage;
    winnerIds: string[];
};

type DrawFromDeckAction = {
    type: "drawFromDeck";
};

type DrawFromDiscardAction = {
    type: "drawFromDiscard";
};

type DiscardAction = {
    cardId: string;
    type: "discard";
};

type KnockAction = {
    type: "knock";
};

type TimeoutAction = {
    type: "timeout";
};

type GameAction =
    | DiscardAction
    | DrawFromDeckAction
    | DrawFromDiscardAction
    | KnockAction
    | TimeoutAction;

type RoundStartedEvent = {
    dealerId: string;
    discardTop: Card;
    firstPlayerId: string;
    hands: Record<string, Card[]>;
    round: number;
    type: "roundStarted";
};

type DrewFromDeckEvent = {
    card: Card;
    playerId: string;
    type: "drewFromDeck";
};

type DrewFromDiscardEvent = {
    card: Card;
    playerId: string;
    type: "drewFromDiscard";
};

type DiscardedEvent = {
    card: Card;
    playerId: string;
    type: "discarded";
};

type KnockedEvent = {
    playerId: string;
    type: "knocked";
};

type DeckReshuffledEvent = {
    deckSize: number;
    type: "deckReshuffled";
};

type TurnTimedOutEvent = {
    playerId: string;
    type: "turnTimedOut";
};

type RoundEndedEvent = {
    result: RoundResult;
    type: "roundEnded";
};

type PlayerEliminatedEvent = {
    playerId: string;
    type: "playerEliminated";
};

type GameEndedEvent = {
    type: "gameEnded";
    winnerIds: string[];
};

type GameEvent =
    | DeckReshuffledEvent
    | DiscardedEvent
    | DrewFromDeckEvent
    | DrewFromDiscardEvent
    | GameEndedEvent
    | KnockedEvent
    | PlayerEliminatedEvent
    | RoundEndedEvent
    | RoundStartedEvent
    | TurnTimedOutEvent;

type ActionErrorCode =
    | "cannotRediscard"
    | "cardNotInHand"
    | "emptyDiscardPile"
    | "gameOver"
    | "notYourTurn"
    | "roundAlreadyKnocked"
    | "roundInProgress"
    | "roundNotInProgress"
    | "unknownPlayer"
    | "wrongTurnStage";

type Transition = {
    events: GameEvent[];
    state: GameState;
};

type ActionSuccess = {
    ok: true;
} & Transition;

type ActionFailure = {
    error: ActionErrorCode;
    ok: false;
};

type ActionResult = ActionFailure | ActionSuccess;

export type {
    ActionErrorCode,
    ActionFailure,
    ActionResult,
    ActionSuccess,
    DeckReshuffledEvent,
    DiscardAction,
    DiscardedEvent,
    DrawFromDeckAction,
    DrawFromDiscardAction,
    DrawnCard,
    DrawSource,
    DrewFromDeckEvent,
    DrewFromDiscardEvent,
    GameAction,
    GameEndedEvent,
    GameEvent,
    GamePhase,
    GameSettings,
    GameState,
    KnockAction,
    KnockedEvent,
    PlayerConfig,
    PlayerEliminatedEvent,
    PlayerState,
    RoundEndedEvent,
    RoundEndReason,
    RoundResult,
    RoundStartedEvent,
    TimeoutAction,
    Transition,
    TurnStage,
    TurnTimedOutEvent,
};
