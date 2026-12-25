import { describe, expect, it } from "vitest";
import { chooseBotAction } from "./choose-bot-action";
import { projectView } from "./game-view";
import { buildState } from "./test-utils";

describe("chooseBotAction", () => {
    it("waits when it isn't the bot's turn", () => {
        const state = buildState({
            discard: "2C",
            players: [
                { hand: "AS KS 5H", id: "alice" },
                { hand: "2D 3D 4D", id: "bot" },
            ],
        });

        const result = chooseBotAction(projectView(state, "bot"));

        expect(result).toBeUndefined();
    });

    it("knocks with a strong hand", () => {
        const state = buildState({
            discard: "2C",
            players: [
                { hand: "AS KS 9S", id: "bot" },
                { hand: "2D 3D 4D", id: "bob" },
            ],
        });

        const result = chooseBotAction(projectView(state, "bot"));

        expect(result).toEqual({ type: "knock" });
    });

    it("doesn't knock after someone else has", () => {
        const state = buildState({
            discard: "2C",
            knockerId: "bob",
            players: [
                { hand: "AS KS 9S", id: "bot" },
                { hand: "2D 3D 4D", id: "bob" },
            ],
        });

        const result = chooseBotAction(projectView(state, "bot"));

        expect(result).toEqual({ type: "drawFromDeck" });
    });

    it("takes the top discard when it improves the hand", () => {
        const state = buildState({
            discard: "QH",
            players: [
                { hand: "AH 2C 3D", id: "bot" },
                { hand: "2D 3D 4D", id: "bob" },
            ],
        });

        const result = chooseBotAction(projectView(state, "bot"));

        expect(result).toEqual({ type: "drawFromDiscard" });
    });

    it("draws from the deck when the discard doesn't help", () => {
        const state = buildState({
            discard: "2C",
            players: [
                { hand: "AH KH 3D", id: "bot" },
                { hand: "2D 3D 4D", id: "bob" },
            ],
        });

        const result = chooseBotAction(projectView(state, "bot"));

        expect(result).toEqual({ type: "drawFromDeck" });
    });

    it("discards the card that leaves the best hand", () => {
        const state = buildState({
            drawn: { cardId: "QH", source: "deck" },
            players: [
                { hand: "AH 2C 3D QH", id: "bot" },
                { hand: "2D 3D 4D", id: "bob" },
            ],
            turnStage: "discard",
        });

        const result = chooseBotAction(projectView(state, "bot"));

        expect(result).toEqual({ cardId: "2C", type: "discard" });
    });

    it("never throws back the card it took from the discard pile", () => {
        const state = buildState({
            drawn: { cardId: "2C", source: "discard" },
            players: [
                { hand: "AH KH QH 2C", id: "bot" },
                { hand: "2D 3D 4D", id: "bob" },
            ],
            turnStage: "discard",
        });

        const result = chooseBotAction(projectView(state, "bot"));

        expect(result).not.toEqual({ cardId: "2C", type: "discard" });
    });
});
