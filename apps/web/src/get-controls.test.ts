import { describe, expect, it } from "vitest";
import { getControls } from "./get-controls";
import { buildRoom } from "./test-utils";

const IDLE = { animating: false, awaitingServer: false };

describe("getControls", () => {
    it("lets the current player draw or knock", () => {
        const room = buildRoom();
        const viewerId = room.game?.currentPlayerId ?? "";

        const result = getControls({ ...room, viewerId }, IDLE);

        expect(result).toMatchObject({
            canDiscard: false,
            canDraw: true,
            canKnock: true,
            isMyTurn: true,
        });
    });

    it("locks input for other players", () => {
        const room = buildRoom();
        const otherId =
            room.game?.players.find(
                (player) => player.id !== room.game?.currentPlayerId
            )?.id ?? "";

        const result = getControls({ ...room, viewerId: otherId }, IDLE);

        expect(result.canDraw).toBe(false);
        expect(result.isMyTurn).toBe(false);
    });

    it("locks input while animating or waiting on the server", () => {
        const room = buildRoom();
        const viewerId = room.game?.currentPlayerId ?? "";

        const animating = getControls(
            { ...room, viewerId },
            { ...IDLE, animating: true }
        );
        const awaiting = getControls(
            { ...room, viewerId },
            { ...IDLE, awaitingServer: true }
        );

        expect(animating.canDraw).toBe(false);
        expect(awaiting.canDraw).toBe(false);
    });

    it("blocks knocking once someone has knocked", () => {
        const room = buildRoom();
        const { game } = room;

        const result = getControls(
            {
                ...room,
                game:
                    game === undefined
                        ? undefined
                        : { ...game, knockerId: "bob" },
                viewerId: game?.currentPlayerId ?? "",
            },
            IDLE
        );

        expect(result.canDraw).toBe(true);
        expect(result.canKnock).toBe(false);
    });

    it("locks the card just taken from the discard pile", () => {
        const room = buildRoom();
        const { game } = room;

        const result = getControls(
            {
                ...room,
                game:
                    game === undefined
                        ? undefined
                        : {
                              ...game,
                              drawn: { cardId: "AS", source: "discard" },
                              turnStage: "discard",
                          },
                viewerId: game?.currentPlayerId ?? "",
            },
            IDLE
        );

        expect(result.canDiscard).toBe(true);
        expect(result.lockedCardId).toBe("AS");
    });
});
