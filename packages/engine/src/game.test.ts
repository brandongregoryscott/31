import { first, last, range } from "lodash-es";
import { describe, expect, it } from "vitest";
import type { ActionResult, GameState } from "./game-state";
import { applyAction, startNextRound } from "./apply-action";
import { createGame } from "./create-game";
import { isThirtyOne } from "./score-hand";
import { buildState, card, cards } from "./test-utils";

const PLAYERS = [
    { id: "alice", name: "Alice" },
    { id: "bob", name: "Bob" },
    { id: "cara", name: "Cara" },
];

describe("game", () => {
    describe("createGame", () => {
        it("deals three cards to each player and turns one card face-up", () => {
            const { state } = createGame({ startingChips: 3 }, PLAYERS, 1);

            expect(state.players.map((player) => player.hand.length)).toEqual([
                3, 3, 3,
            ]);
            expect(state.discard).toHaveLength(1);
            expect(state.deck).toHaveLength(52 - 9 - 1);
        });

        it("starts with the player after the dealer", () => {
            const { state } = createGame({ startingChips: 3 }, PLAYERS, 1);

            expect(state.dealerIndex).toBe(2);
            expect(state.currentPlayerIndex).toBe(0);
        });

        it("emits a roundStarted event with every hand", () => {
            const { events, state } = createGame(
                { startingChips: 3 },
                PLAYERS,
                1
            );

            expect(first(events)).toMatchObject({
                dealerId: "cara",
                firstPlayerId: "alice",
                hands: {
                    alice: first(state.players)?.hand,
                    bob: state.players[1]?.hand,
                    cara: state.players[2]?.hand,
                },
                round: 1,
                type: "roundStarted",
            });
        });

        it("deals the same cards for the same seed", () => {
            const original = createGame({ startingChips: 3 }, PLAYERS, 99);
            const second = createGame({ startingChips: 3 }, PLAYERS, 99);

            expect(original.state).toEqual(second.state);
        });

        it.each([
            [[{ id: "alice", name: "Alice" }], 3],
            [
                range(9).map((index) => ({
                    id: `p${index}`,
                    name: `P${index}`,
                })),
                3,
            ],
            [PLAYERS, 0],
            [PLAYERS, 11],
            [PLAYERS, 2.5],
        ])("rejects invalid setups", (players, startingChips) => {
            const result = () => createGame({ startingChips }, players, 1);

            expect(result).toThrow(RangeError);
        });

        it("rejects duplicate player ids", () => {
            const players = [
                { id: "alice", name: "Alice" },
                { id: "alice", name: "Alice again" },
            ];

            const result = () => createGame({ startingChips: 3 }, players, 1);

            expect(result).toThrow("unique");
        });

        it("ends the round immediately when a player is dealt 31", () => {
            const seed = findSeed((state) =>
                state.players.some((player) => isThirtyOne(player.hand))
            );

            const { events, state } = createGame(
                { startingChips: 3 },
                PLAYERS,
                seed
            );

            expect(state.phase).toBe("roundOver");
            expect(events.map((event) => event.type)).toContain("roundEnded");
            expect(state.lastRoundResult?.reason).toBe("thirtyOne");
        });
    });

    describe("applyAction", () => {
        it("does not mutate the original state", () => {
            const state = buildState({
                deck: "2C 3C",
                discard: "4D",
                players: [
                    { hand: "5H 6H 7H", id: "alice" },
                    { hand: "8S 9S 10S", id: "bob" },
                ],
            });
            const snapshot = structuredClone(state);

            applyAction(state, "alice", { type: "drawFromDeck" });

            expect(state).toEqual(snapshot);
        });

        it("rejects actions from unknown players", () => {
            const state = twoPlayerState();

            const result = applyAction(state, "zed", { type: "drawFromDeck" });

            expect(result).toEqual({ error: "unknownPlayer", ok: false });
        });

        it("rejects actions out of turn", () => {
            const state = twoPlayerState();

            const result = applyAction(state, "bob", { type: "drawFromDeck" });

            expect(result).toEqual({ error: "notYourTurn", ok: false });
        });

        it("rejects actions between rounds", () => {
            const state = buildState({
                ...twoPlayerOptions(),
                phase: "roundOver",
            });

            const result = applyAction(state, "alice", {
                type: "drawFromDeck",
            });

            expect(result).toEqual({ error: "roundNotInProgress", ok: false });
        });

        it("rejects actions after the game is over", () => {
            const state = buildState({
                ...twoPlayerOptions(),
                phase: "gameOver",
            });

            const result = applyAction(state, "alice", {
                type: "drawFromDeck",
            });

            expect(result).toEqual({ error: "gameOver", ok: false });
        });

        describe("drawing", () => {
            it("draws the top card of the deck", () => {
                const state = twoPlayerState();

                const result = expectOk(
                    applyAction(state, "alice", { type: "drawFromDeck" })
                );

                expect(handIds(result.state, "alice")).toEqual([
                    "5H",
                    "6H",
                    "7H",
                    "2C",
                ]);
                expect(result.state.deck.map((card) => card.id)).toEqual([
                    "3C",
                ]);
                expect(result.state.turnStage).toBe("discard");
                expect(result.events).toEqual([
                    {
                        card: card("2C"),
                        playerId: "alice",
                        type: "drewFromDeck",
                    },
                ]);
            });

            it("takes the top card of the discard pile", () => {
                const state = buildState({
                    ...twoPlayerOptions(),
                    discard: "4D 9C",
                });

                const result = expectOk(
                    applyAction(state, "alice", { type: "drawFromDiscard" })
                );

                expect(handIds(result.state, "alice")).toContain("9C");
                expect(result.state.discard.map((card) => card.id)).toEqual([
                    "4D",
                ]);
                expect(result.state.drawn).toEqual({
                    cardId: "9C",
                    source: "discard",
                });
            });

            it("rejects drawing twice", () => {
                const state = twoPlayerState();
                const drawn = expectOk(
                    applyAction(state, "alice", { type: "drawFromDeck" })
                ).state;

                const result = applyAction(drawn, "alice", {
                    type: "drawFromDiscard",
                });

                expect(result).toEqual({ error: "wrongTurnStage", ok: false });
            });

            it("rejects drawing from an empty discard pile", () => {
                const state = buildState({
                    ...twoPlayerOptions(),
                    discard: "",
                });

                const result = applyAction(state, "alice", {
                    type: "drawFromDiscard",
                });

                expect(result).toEqual({
                    error: "emptyDiscardPile",
                    ok: false,
                });
            });

            it("reshuffles the discard pile into the deck when the deck is empty", () => {
                const state = buildState({
                    ...twoPlayerOptions(),
                    deck: "",
                    discard: "2C 3C 4C 5C",
                });

                const result = expectOk(
                    applyAction(state, "alice", { type: "drawFromDeck" })
                );

                expect(first(result.events)).toEqual({
                    deckSize: 3,
                    type: "deckReshuffled",
                });
                expect(result.state.discard.map((card) => card.id)).toEqual([
                    "5C",
                ]);
                expect(result.state.deck).toHaveLength(2);
                expect(handIds(result.state, "alice")).toHaveLength(4);
            });
        });

        describe("discarding", () => {
            it("discards a card and passes the turn", () => {
                const state = twoPlayerState();
                const drawn = expectOk(
                    applyAction(state, "alice", { type: "drawFromDeck" })
                ).state;

                const result = expectOk(
                    applyAction(drawn, "alice", {
                        cardId: "5H",
                        type: "discard",
                    })
                );

                expect(handIds(result.state, "alice")).toEqual([
                    "6H",
                    "7H",
                    "2C",
                ]);
                expect(last(result.state.discard)?.id).toBe("5H");
                expect(result.state.currentPlayerIndex).toBe(1);
                expect(result.state.turnStage).toBe("draw");
            });

            it("allows discarding the card just drawn from the deck", () => {
                const state = twoPlayerState();
                const drawn = expectOk(
                    applyAction(state, "alice", { type: "drawFromDeck" })
                ).state;

                const result = applyAction(drawn, "alice", {
                    cardId: "2C",
                    type: "discard",
                });

                expect(result.ok).toBe(true);
            });

            it("rejects discarding the card just taken from the discard pile", () => {
                const state = twoPlayerState();
                const drawn = expectOk(
                    applyAction(state, "alice", { type: "drawFromDiscard" })
                ).state;

                const result = applyAction(drawn, "alice", {
                    cardId: "4D",
                    type: "discard",
                });

                expect(result).toEqual({ error: "cannotRediscard", ok: false });
            });

            it("rejects discarding before drawing", () => {
                const state = twoPlayerState();

                const result = applyAction(state, "alice", {
                    cardId: "5H",
                    type: "discard",
                });

                expect(result).toEqual({ error: "wrongTurnStage", ok: false });
            });

            it("rejects discarding a card not in hand", () => {
                const state = twoPlayerState();
                const drawn = expectOk(
                    applyAction(state, "alice", { type: "drawFromDeck" })
                ).state;

                const result = applyAction(drawn, "alice", {
                    cardId: "AS",
                    type: "discard",
                });

                expect(result).toEqual({ error: "cardNotInHand", ok: false });
            });

            it("skips eliminated players", () => {
                const state = buildState({
                    deck: "2C 3C",
                    discard: "4D",
                    players: [
                        { hand: "5H 6H 7H", id: "alice" },
                        { chips: 0, eliminated: true, hand: "", id: "bob" },
                        { hand: "8S 9S 10S", id: "cara" },
                    ],
                });

                const result = playTurn(state, "alice", "drawFromDeck", "2C");

                expect(result.currentPlayerIndex).toBe(2);
            });
        });

        describe("knocking", () => {
            it("ends the knocker's turn without drawing", () => {
                const state = twoPlayerState();

                const result = expectOk(
                    applyAction(state, "alice", { type: "knock" })
                );

                expect(result.state.knockerId).toBe("alice");
                expect(result.state.currentPlayerIndex).toBe(1);
                expect(handIds(result.state, "alice")).toEqual([
                    "5H",
                    "6H",
                    "7H",
                ]);
                expect(result.events).toEqual([
                    { playerId: "alice", type: "knocked" },
                ]);
            });

            it("rejects knocking after drawing", () => {
                const state = twoPlayerState();
                const drawn = expectOk(
                    applyAction(state, "alice", { type: "drawFromDeck" })
                ).state;

                const result = applyAction(drawn, "alice", { type: "knock" });

                expect(result).toEqual({ error: "wrongTurnStage", ok: false });
            });

            it("rejects a second knock", () => {
                const state = buildState({
                    ...threePlayerOptions(),
                    currentPlayerIndex: 1,
                    knockerId: "alice",
                });

                const result = applyAction(state, "bob", { type: "knock" });

                expect(result).toEqual({
                    error: "roundAlreadyKnocked",
                    ok: false,
                });
            });

            it("gives every other player exactly one more turn", () => {
                const knocked = expectOk(
                    applyAction(threePlayerState(), "alice", { type: "knock" })
                ).state;
                const afterBob = playTurn(knocked, "bob", "drawFromDeck", "2C");

                const result = expectOk(
                    applyAction(afterBob, "cara", { type: "drawFromDeck" })
                );
                const final = expectOk(
                    applyAction(result.state, "cara", {
                        cardId: "3C",
                        type: "discard",
                    })
                );

                expect(afterBob.phase).toBe("playing");
                expect(afterBob.currentPlayerIndex).toBe(2);
                expect(final.state.phase).toBe("roundOver");
                expect(final.state.lastRoundResult?.reason).toBe("knock");
            });

            it("allows a quick knock on the first turn of the round", () => {
                const { state } = createGame(
                    { startingChips: 3 },
                    PLAYERS,
                    findSeed((candidate) => candidate.phase === "playing")
                );

                const result = applyAction(state, "alice", { type: "knock" });

                expect(result.ok).toBe(true);
            });
        });

        describe("scoring a knocked round", () => {
            it("takes one chip from the lowest hand", () => {
                const state = finalTurnState({
                    alice: "KH QH 9H",
                    bob: "2C 3D 4H",
                    cara: "AS KS 2D",
                });

                const result = finishFinalTurn(state);

                expect(result.lastRoundResult?.chipChanges).toEqual({
                    bob: -1,
                });
                expect(chips(result)).toEqual({ alice: 3, bob: 2, cara: 3 });
            });

            it("takes two chips from a knocker with the lowest hand", () => {
                const state = finalTurnState({
                    alice: "2C 3D 4H",
                    bob: "KH QH 9H",
                    cara: "AS KS 2D",
                });

                const result = finishFinalTurn(state);

                expect(result.lastRoundResult?.chipChanges).toEqual({
                    alice: -2,
                });
            });

            it("takes chips from every player tied for lowest", () => {
                const state = finalTurnState({
                    alice: "KH QH 9H",
                    bob: "2C 3D 5H",
                    cara: "5C 2D 3H",
                });

                const result = finishFinalTurn(state);

                expect(result.lastRoundResult?.chipChanges).toEqual({
                    bob: -1,
                    cara: -1,
                });
            });

            it("takes two chips from a knocker tied for lowest", () => {
                const state = finalTurnState({
                    alice: "2C 3D 5H",
                    bob: "KH QH 9H",
                    cara: "5C 2D 3H",
                });

                const result = finishFinalTurn(state);

                expect(result.lastRoundResult?.chipChanges).toEqual({
                    alice: -2,
                    cara: -1,
                });
            });

            it("reveals every hand and score", () => {
                const state = finalTurnState({
                    alice: "KH QH 9H",
                    bob: "2C 3D 4H",
                    cara: "AS KS 2D",
                });

                const result = finishFinalTurn(state);

                expect(result.lastRoundResult).toMatchObject({
                    knockerId: "alice",
                    reason: "knock",
                    scores: { alice: 29, bob: 4, cara: 21 },
                });
                expect(result.lastRoundResult?.hands.bob).toEqual(
                    cards("2C 3D 4H")
                );
            });

            it("never takes more chips than a player has", () => {
                const state = finalTurnState(
                    { alice: "2C 3D 4H", bob: "KH QH 9H", cara: "AS KS 2D" },
                    { alice: 1 }
                );

                const result = finishFinalTurn(state);

                expect(result.lastRoundResult?.chipChanges).toEqual({
                    alice: -1,
                });
                expect(chips(result).alice).toBe(0);
            });
        });

        describe("thirty-one", () => {
            it("ends the round immediately when a player discards to 31", () => {
                const state = buildState({
                    ...threePlayerOptions(),
                    deck: "AS 2C",
                    players: [
                        { hand: "KS QS 4D", id: "alice" },
                        { hand: "2D 3D 4H", id: "bob" },
                        { hand: "9C 8C 7C", id: "cara" },
                    ],
                });

                const result = playTurn(state, "alice", "drawFromDeck", "4D");

                expect(result.phase).toBe("roundOver");
                expect(result.lastRoundResult).toMatchObject({
                    chipChanges: { bob: -1, cara: -1 },
                    reason: "thirtyOne",
                    thirtyOnePlayerIds: ["alice"],
                });
            });

            it("beats a knock and costs the knocker only one chip", () => {
                const state = buildState({
                    ...threePlayerOptions(),
                    currentPlayerIndex: 1,
                    deck: "AS 2C",
                    knockerId: "alice",
                    players: [
                        { hand: "2D 3D 4H", id: "alice" },
                        { hand: "KS QS 4D", id: "bob" },
                        { hand: "9C 8C 7C", id: "cara" },
                    ],
                });

                const result = playTurn(state, "bob", "drawFromDeck", "4D");

                expect(result.lastRoundResult?.chipChanges).toEqual({
                    alice: -1,
                    cara: -1,
                });
            });

            it("ends the round on 31 during the last turn of the final lap", () => {
                const state = buildState({
                    ...threePlayerOptions(),
                    currentPlayerIndex: 2,
                    deck: "AS 2C",
                    knockerId: "alice",
                    players: [
                        { hand: "KH QH 9H", id: "alice" },
                        { hand: "2D 3D 4H", id: "bob" },
                        { hand: "KS QS 4D", id: "cara" },
                    ],
                });

                const result = playTurn(state, "cara", "drawFromDeck", "4D");

                expect(result.lastRoundResult?.reason).toBe("thirtyOne");
                expect(result.lastRoundResult?.chipChanges).toEqual({
                    alice: -1,
                    bob: -1,
                });
            });

            it("does not treat three aces as 31", () => {
                const state = buildState({
                    ...threePlayerOptions(),
                    deck: "AC 2C",
                    players: [
                        { hand: "AD AH 4D", id: "alice" },
                        { hand: "2D 3D 4H", id: "bob" },
                        { hand: "9C 8C 7C", id: "cara" },
                    ],
                });

                const result = playTurn(state, "alice", "drawFromDeck", "4D");

                expect(result.phase).toBe("playing");
            });
        });

        describe("elimination", () => {
            it("eliminates players who reach zero chips", () => {
                const state = finalTurnState(
                    { alice: "KH QH 9H", bob: "2C 3D 4H", cara: "AS KS 2D" },
                    { bob: 1 }
                );

                const result = finishFinalTurnWithEvents(state);

                expect(result.state.players[1]?.eliminated).toBe(true);
                expect(result.events).toContainEqual({
                    playerId: "bob",
                    type: "playerEliminated",
                });
                expect(result.state.phase).toBe("roundOver");
            });

            it("ends the game when one player has chips left", () => {
                const state = buildState({
                    currentPlayerIndex: 1,
                    deck: "2S 3S",
                    discard: "4S",
                    knockerId: "alice",
                    players: [
                        { hand: "KH QH 9H", id: "alice" },
                        { chips: 1, hand: "2C 3D 4H", id: "bob" },
                    ],
                });

                const result = playTurnWithEvents(
                    state,
                    "bob",
                    "drawFromDeck",
                    "2S"
                );

                expect(result.state.phase).toBe("gameOver");
                expect(result.state.winnerIds).toEqual(["alice"]);
                expect(last(result.events)).toEqual({
                    type: "gameEnded",
                    winnerIds: ["alice"],
                });
            });

            it("shares the win when every remaining player is eliminated at once", () => {
                const state = buildState({
                    currentPlayerIndex: 1,
                    deck: "2S 3S",
                    discard: "4S",
                    knockerId: "alice",
                    players: [
                        { chips: 1, hand: "2C 3D 4H", id: "alice" },
                        { chips: 1, hand: "4C 3H 2D", id: "bob" },
                    ],
                });

                const result = playTurn(state, "bob", "drawFromDeck", "2S");

                expect(result.phase).toBe("gameOver");
                expect(result.winnerIds).toEqual(["alice", "bob"]);
            });
        });

        describe("timeout", () => {
            it("draws from the deck and discards the drawn card", () => {
                const state = twoPlayerState();

                const result = expectOk(
                    applyAction(state, "alice", { type: "timeout" })
                );

                expect(handIds(result.state, "alice")).toEqual([
                    "5H",
                    "6H",
                    "7H",
                ]);
                expect(last(result.state.discard)?.id).toBe("2C");
                expect(result.state.currentPlayerIndex).toBe(1);
                expect(result.events.map((event) => event.type)).toEqual([
                    "turnTimedOut",
                    "drewFromDeck",
                    "discarded",
                ]);
            });

            it("keeps the best hand after taking the discard", () => {
                const state = buildState({
                    ...twoPlayerOptions(),
                    discard: "AH",
                    players: [
                        { hand: "5H 6H 2C", id: "alice" },
                        { hand: "8S 9S 10S", id: "bob" },
                    ],
                });
                const drawn = expectOk(
                    applyAction(state, "alice", { type: "drawFromDiscard" })
                ).state;

                const result = expectOk(
                    applyAction(drawn, "alice", { type: "timeout" })
                );

                expect(handIds(result.state, "alice")).toEqual([
                    "5H",
                    "6H",
                    "AH",
                ]);
            });
        });
    });

    describe("startNextRound", () => {
        it("rotates the dealer and deals a fresh round", () => {
            const state = buildState({
                ...threePlayerOptions(),
                dealerIndex: 0,
                phase: "roundOver",
            });

            const result = expectOk(startNextRound(state));

            expect(result.state.dealerIndex).toBe(1);
            expect(result.state.round).toBe(2);
            expect(result.state.knockerId).toBeUndefined();
            expect(first(result.events)?.type).toBe("roundStarted");
        });

        it("skips eliminated players when rotating the dealer and dealing", () => {
            const state = buildState({
                dealerIndex: 0,
                phase: "roundOver",
                players: [
                    { hand: "", id: "alice" },
                    { chips: 0, eliminated: true, hand: "", id: "bob" },
                    { hand: "", id: "cara" },
                ],
            });

            const result = expectOk(startNextRound(state));

            expect(result.state.dealerIndex).toBe(2);
            expect(result.state.players[1]?.hand).toEqual([]);
            expect(result.state.deck).toHaveLength(52 - 6 - 1);
        });

        it("rejects starting a round while one is in progress", () => {
            const state = twoPlayerState();

            const result = startNextRound(state);

            expect(result).toEqual({ error: "roundInProgress", ok: false });
        });

        it("rejects starting a round after the game is over", () => {
            const state = buildState({
                ...twoPlayerOptions(),
                phase: "gameOver",
            });

            const result = startNextRound(state);

            expect(result).toEqual({ error: "gameOver", ok: false });
        });
    });
});

const twoPlayerOptions = () => ({
    deck: "2C 3C",
    discard: "4D",
    players: [
        { hand: "5H 6H 7H", id: "alice" },
        { hand: "8S 9S 10S", id: "bob" },
    ],
});

const twoPlayerState = (): GameState => buildState(twoPlayerOptions());

const threePlayerOptions = () => ({
    deck: "2C 3C 4C 5C",
    discard: "6D",
    players: [
        { hand: "5H 6H 7H", id: "alice" },
        { hand: "8S 9S 10S", id: "bob" },
        { hand: "2D 3D 4H", id: "cara" },
    ],
});

const threePlayerState = (): GameState => buildState(threePlayerOptions());

const finalTurnState = (
    hands: Record<"alice" | "bob" | "cara", string>,
    startingChips: Partial<Record<"alice" | "bob" | "cara", number>> = {}
): GameState =>
    buildState({
        currentPlayerIndex: 2,
        deck: "2S 3S",
        discard: "4S",
        knockerId: "alice",
        players: (["alice", "bob", "cara"] as const).map((id) => ({
            chips: startingChips[id],
            hand: hands[id],
            id,
        })),
    });

const finishFinalTurn = (state: GameState): GameState =>
    finishFinalTurnWithEvents(state).state;

const finishFinalTurnWithEvents = (state: GameState) =>
    playTurnWithEvents(state, "cara", "drawFromDeck", "2S");

const playTurn = (
    state: GameState,
    playerId: string,
    draw: "drawFromDeck" | "drawFromDiscard",
    discardId: string
): GameState => playTurnWithEvents(state, playerId, draw, discardId).state;

const playTurnWithEvents = (
    state: GameState,
    playerId: string,
    draw: "drawFromDeck" | "drawFromDiscard",
    discardId: string
) => {
    const drawn = expectOk(applyAction(state, playerId, { type: draw }));
    const discarded = expectOk(
        applyAction(drawn.state, playerId, {
            cardId: discardId,
            type: "discard",
        })
    );

    return {
        events: [...drawn.events, ...discarded.events],
        state: discarded.state,
    };
};

const expectOk = (result: ActionResult) => {
    if (!result.ok) {
        throw new Error(`Expected success but got ${result.error}`);
    }

    return result;
};

const handIds = (state: GameState, playerId: string): string[] =>
    state.players
        .find((player) => player.id === playerId)
        ?.hand.map((card) => card.id) ?? [];

const chips = (state: GameState): Record<string, number> =>
    Object.fromEntries(
        state.players.map((player) => [player.id, player.chips])
    );

const findSeed = (predicate: (state: GameState) => boolean): number => {
    for (let seed = 0; seed < 100_000; seed++) {
        const { state } = createGame({ startingChips: 3 }, PLAYERS, seed);

        if (predicate(state)) {
            return seed;
        }
    }

    throw new Error("No matching seed found");
};
