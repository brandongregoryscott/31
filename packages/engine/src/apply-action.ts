import { first, isEmpty, last } from "lodash-es";
import type {
    ActionErrorCode,
    ActionFailure,
    ActionResult,
    GameAction,
    GameEvent,
    GameState,
} from "./game-state";
import { currentPlayer, nextActiveIndex } from "./active-players";
import { endRound } from "./end-round";
import { isThirtyOne, scoreHand } from "./score-hand";
import { shuffle } from "./shuffle";
import { startRound } from "./start-round";
import { takeCard } from "./take-card";

const applyAction = (
    state: GameState,
    playerId: string,
    action: GameAction
): ActionResult => {
    if (state.phase === "gameOver") {
        return fail("gameOver");
    }

    if (state.phase !== "playing") {
        return fail("roundNotInProgress");
    }

    const playerIndex = state.players.findIndex(
        (player) => player.id === playerId
    );

    if (playerIndex === -1) {
        return fail("unknownPlayer");
    }

    if (playerIndex !== state.currentPlayerIndex) {
        return fail("notYourTurn");
    }

    const draft = structuredClone(state);
    const events: GameEvent[] = [];
    const error = handleAction(draft, action, events);

    if (error !== undefined) {
        return fail(error);
    }

    return { events, ok: true, state: draft };
};

const startNextRound = (state: GameState): ActionResult => {
    if (state.phase === "gameOver") {
        return fail("gameOver");
    }

    if (state.phase === "playing") {
        return fail("roundInProgress");
    }

    const draft = structuredClone(state);

    draft.dealerIndex = nextActiveIndex(draft, draft.dealerIndex);

    return { events: startRound(draft), ok: true, state: draft };
};

const handleAction = (
    draft: GameState,
    action: GameAction,
    events: GameEvent[]
): ActionErrorCode | undefined => {
    switch (action.type) {
        case "discard":
            return discardCard(draft, action.cardId, events);
        case "drawFromDeck":
            return drawFromDeck(draft, events);
        case "drawFromDiscard":
            return drawFromDiscard(draft, events);
        case "knock":
            return knock(draft, events);
        case "timeout":
            return playTimeout(draft, events);
    }
};

const drawFromDeck = (
    draft: GameState,
    events: GameEvent[]
): ActionErrorCode | undefined => {
    if (draft.turnStage !== "draw") {
        return "wrongTurnStage";
    }

    if (isEmpty(draft.deck)) {
        reshuffleDiscardPile(draft, events);
    }

    const card = takeCard(draft.deck);
    const player = currentPlayer(draft);

    player.hand.push(card);
    draft.drawn = { cardId: card.id, source: "deck" };
    draft.turnStage = "discard";
    events.push({ card, playerId: player.id, type: "drewFromDeck" });

    return undefined;
};

const drawFromDiscard = (
    draft: GameState,
    events: GameEvent[]
): ActionErrorCode | undefined => {
    if (draft.turnStage !== "draw") {
        return "wrongTurnStage";
    }

    const card = draft.discard.pop();

    if (card === undefined) {
        return "emptyDiscardPile";
    }

    const player = currentPlayer(draft);

    player.hand.push(card);
    draft.drawn = { cardId: card.id, source: "discard" };
    draft.turnStage = "discard";
    events.push({ card, playerId: player.id, type: "drewFromDiscard" });

    return undefined;
};

const discardCard = (
    draft: GameState,
    cardId: string,
    events: GameEvent[]
): ActionErrorCode | undefined => {
    if (draft.turnStage !== "discard") {
        return "wrongTurnStage";
    }

    const player = currentPlayer(draft);
    const cardIndex = player.hand.findIndex((card) => card.id === cardId);

    if (cardIndex === -1) {
        return "cardNotInHand";
    }

    if (draft.drawn?.source === "discard" && draft.drawn.cardId === cardId) {
        return "cannotRediscard";
    }

    const [card] = player.hand.splice(cardIndex, 1);

    if (card === undefined) {
        return "cardNotInHand";
    }

    draft.discard.push(card);
    draft.drawn = undefined;
    draft.turnStage = "draw";
    events.push({ card, playerId: player.id, type: "discarded" });

    if (isThirtyOne(player.hand)) {
        endRound(draft, "thirtyOne", events);

        return undefined;
    }

    advanceTurn(draft, events);

    return undefined;
};

const knock = (
    draft: GameState,
    events: GameEvent[]
): ActionErrorCode | undefined => {
    if (draft.turnStage !== "draw") {
        return "wrongTurnStage";
    }

    if (draft.knockerId !== undefined) {
        return "roundAlreadyKnocked";
    }

    const player = currentPlayer(draft);

    draft.knockerId = player.id;
    events.push({ playerId: player.id, type: "knocked" });
    advanceTurn(draft, events);

    return undefined;
};

const playTimeout = (
    draft: GameState,
    events: GameEvent[]
): ActionErrorCode | undefined => {
    events.push({ playerId: currentPlayer(draft).id, type: "turnTimedOut" });

    if (draft.turnStage === "draw") {
        const error = drawFromDeck(draft, events);

        if (error !== undefined) {
            return error;
        }
    }

    return discardCard(draft, chooseTimeoutDiscard(draft), events);
};

const chooseTimeoutDiscard = (draft: GameState): string => {
    const { drawn } = draft;
    const { hand } = currentPlayer(draft);

    if (drawn?.source === "deck") {
        return drawn.cardId;
    }

    const candidates = hand.filter((card) => card.id !== drawn?.cardId);
    let bestCardId = first(candidates)?.id ?? "";
    let bestScore = -Infinity;

    for (const candidate of candidates) {
        const score = scoreHand(
            hand.filter((card) => card.id !== candidate.id)
        );

        if (score > bestScore) {
            bestScore = score;
            bestCardId = candidate.id;
        }
    }

    return bestCardId;
};

const advanceTurn = (draft: GameState, events: GameEvent[]) => {
    const nextIndex = nextActiveIndex(draft, draft.currentPlayerIndex);

    if (draft.players[nextIndex]?.id === draft.knockerId) {
        endRound(draft, "knock", events);

        return;
    }

    draft.currentPlayerIndex = nextIndex;
    draft.turnStage = "draw";
};

const reshuffleDiscardPile = (draft: GameState, events: GameEvent[]) => {
    const top = last(draft.discard);
    const shuffled = shuffle(draft.discard.slice(0, -1), draft.rngState);

    draft.rngState = shuffled.rngState;
    draft.deck = shuffled.items;
    draft.discard = top === undefined ? [] : [top];
    events.push({ deckSize: draft.deck.length, type: "deckReshuffled" });
};

const fail = (error: ActionErrorCode): ActionFailure => ({ error, ok: false });

export { applyAction, startNextRound };
