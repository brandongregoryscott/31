import type { Card } from "@31/engine";
import { describe, expect, it } from "vitest";
import { describeMoves } from "./describe-moves";
import { buildRoom } from "./test-utils";

const NINE: Card = { id: "9H", rank: "9", suit: "hearts" };

describe("describeMoves", () => {
    const room = buildRoom("alice");

    it("names the player and the card", () => {
        expect(
            describeMoves(
                [{ card: NINE, playerId: "bob", type: "drewFromDiscard" }],
                room
            )
        ).toBe("Bob takes the 9♥.");
        expect(
            describeMoves(
                [{ card: NINE, playerId: "alice", type: "discarded" }],
                room
            )
        ).toBe("You throw the 9♥.");
    });

    it("doesn't reveal what others draw from the deck", () => {
        expect(
            describeMoves([{ playerId: "bob", type: "drewFromDeck" }], room)
        ).toBe("Bob draws from the deck.");
        expect(
            describeMoves(
                [{ card: NINE, playerId: "alice", type: "drewFromDeck" }],
                room
            )
        ).toBe("You drew the 9♥.");
    });

    it("keeps only the latest move, skipping events without one", () => {
        expect(
            describeMoves(
                [
                    { playerId: "bob", type: "drewFromDeck" },
                    { card: NINE, playerId: "bob", type: "discarded" },
                    { playerId: "bob", type: "playerEliminated" },
                ],
                room
            )
        ).toBe("Bob throws the 9♥.");
        expect(describeMoves([], room)).toBeUndefined();
    });
});
