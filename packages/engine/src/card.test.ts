import { describe, expect, it } from "vitest";
import { cardValue, createDeck, parseCardId } from "./card";

describe("card", () => {
    describe("createDeck", () => {
        it("creates 52 unique cards", () => {
            const result = createDeck();

            expect(new Set(result.map((card) => card.id)).size).toBe(52);
        });
    });

    describe("cardValue", () => {
        it.each([
            ["AS", 11],
            ["KH", 10],
            ["QD", 10],
            ["JC", 10],
            ["10S", 10],
            ["7H", 7],
            ["2C", 2],
        ])("values %s at %d", (id, expected) => {
            const card = parseCardId(id);

            const result = card === undefined ? undefined : cardValue(card);

            expect(result).toBe(expected);
        });
    });

    describe("parseCardId", () => {
        it("parses a two-character rank", () => {
            const result = parseCardId("10H");

            expect(result).toEqual({ id: "10H", rank: "10", suit: "hearts" });
        });

        it.each(["", "1H", "AX", "11S", "A"])("rejects %j", (id) => {
            const result = parseCardId(id);

            expect(result).toBeUndefined();
        });
    });
});
