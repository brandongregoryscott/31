import { parseCardId } from "@31/engine";
import { describe, expect, it } from "vitest";
import { summarizeHand } from "./hand-summary";

const cards = (...ids: string[]) =>
    ids.map((id) => {
        const card = parseCardId(id);

        if (card === undefined) {
            throw new Error(`Unknown card ${id}`);
        }

        return card;
    });

describe("summarizeHand", () => {
    it("totals the best suit and names the cards that count", () => {
        expect(summarizeHand(cards("KS", "9S", "4H"), undefined)).toEqual({
            countingIds: ["KS", "9S"],
            suit: "spades",
            total: 19,
        });
    });

    it("counts every card of three of a kind", () => {
        expect(summarizeHand(cards("7S", "7H", "7C"), undefined)).toEqual({
            countingIds: ["7S", "7H", "7C"],
            suit: undefined,
            total: 30.5,
        });
    });

    it("leaves out the selected card after drawing", () => {
        const hand = cards("KS", "9S", "4H", "QS");

        expect(summarizeHand(hand, "4H")?.total).toBe(29);
        expect(summarizeHand(hand, "KS")?.total).toBe(19);
    });

    it("has nothing to show for four cards until one is picked", () => {
        expect(
            summarizeHand(cards("KS", "9S", "4H", "QS"), undefined)
        ).toBeUndefined();
    });
});
