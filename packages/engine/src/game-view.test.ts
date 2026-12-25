import { first } from "lodash-es";
import { describe, expect, it } from "vitest";
import { applyAction } from "./apply-action";
import { createGame } from "./create-game";
import { projectEvent, projectView } from "./game-view";
import { buildState, card, cards } from "./test-utils";

describe("game-view", () => {
    describe("projectView", () => {
        it("shows only the viewer's own hand", () => {
            const { state } = createGame(
                { startingChips: 3 },
                [
                    { id: "alice", name: "Alice" },
                    { id: "bob", name: "Bob" },
                ],
                1
            );

            const result = projectView(state, "bob");

            expect(result.hand).toEqual(state.players[1]?.hand);
            expect(JSON.stringify(result)).not.toContain(
                JSON.stringify(first(state.players)?.hand)
            );
            expect(result.players.map((player) => player.handSize)).toEqual([
                3, 3,
            ]);
        });

        it("hides the deck order", () => {
            const { state } = createGame(
                { startingChips: 3 },
                [
                    { id: "alice", name: "Alice" },
                    { id: "bob", name: "Bob" },
                ],
                1
            );

            const result = projectView(state, "alice");

            expect(result).not.toHaveProperty("deck");
            expect(result).not.toHaveProperty("rngState");
            expect(result.deckSize).toBe(state.deck.length);
        });

        it("shows the drawn card only to the current player", () => {
            const state = buildState({
                deck: "2C 3C",
                discard: "4D",
                players: [
                    { hand: "5H 6H 7H", id: "alice" },
                    { hand: "8S 9S 10S", id: "bob" },
                ],
            });
            const result = applyAction(state, "alice", {
                type: "drawFromDeck",
            });

            const aliceView = result.ok
                ? projectView(result.state, "alice")
                : undefined;
            const bobView = result.ok
                ? projectView(result.state, "bob")
                : undefined;

            expect(aliceView?.drawn).toEqual({ cardId: "2C", source: "deck" });
            expect(bobView?.drawn).toBeUndefined();
        });
    });

    describe("projectEvent", () => {
        it("hides other players' hands when a round starts", () => {
            const event = {
                dealerId: "bob",
                discardTop: card("4D"),
                firstPlayerId: "alice",
                hands: { alice: cards("5H 6H 7H"), bob: cards("8S 9S 10S") },
                round: 1,
                type: "roundStarted" as const,
            };

            const result = projectEvent(event, "alice");

            expect(result).toMatchObject({
                hand: cards("5H 6H 7H"),
                handSizes: { alice: 3, bob: 3 },
            });
            expect(result).not.toHaveProperty("hands");
        });

        it("hides a deck draw from other players", () => {
            const event = {
                card: card("AS"),
                playerId: "alice",
                type: "drewFromDeck" as const,
            };

            const result = projectEvent(event, "bob");

            expect(result).toEqual({ playerId: "alice", type: "drewFromDeck" });
        });

        it("shows a deck draw to the player who drew", () => {
            const event = {
                card: card("AS"),
                playerId: "alice",
                type: "drewFromDeck" as const,
            };

            const result = projectEvent(event, "alice");

            expect(result).toEqual(event);
        });
    });
});
