import { describe, expect, it } from "vitest";
import { isThirtyOne, scoreHand } from "./score-hand";
import { cards } from "./test-utils";

describe("score-hand", () => {
    describe("scoreHand", () => {
        it.each([
            ["AS KS 5H", 21],
            ["AS KS QS", 31],
            ["2C 3D 4H", 4],
            ["9H 8H 2C", 17],
            ["JD QC KH", 10],
            ["10C 10D 10H", 30.5],
            ["AC AD AH", 30.5],
            ["2C 2D 2H", 30.5],
            ["AS 9S 2D", 20],
        ])("scores %s as %d", (hand, expected) => {
            const result = scoreHand(cards(hand));

            expect(result).toBe(expected);
        });
    });

    describe("isThirtyOne", () => {
        it.each([
            ["AS KS QS", true],
            ["AH 10H JH", true],
            ["AS KS QH", false],
            ["AC AD AH", false],
        ])("%s is %s", (hand, expected) => {
            const result = isThirtyOne(cards(hand));

            expect(result).toBe(expected);
        });
    });
});
