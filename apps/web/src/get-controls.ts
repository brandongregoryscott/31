import type { RoomView } from "@31/protocol";

type ControlFlags = {
    animating: boolean;
    awaitingServer: boolean;
};

type TableControls = {
    canDiscard: boolean;
    canDraw: boolean;
    canKnock: boolean;
    isMyTurn: boolean;
    lockedCardId?: string;
};

const getControls = (
    room: RoomView | undefined,
    flags: ControlFlags
): TableControls => {
    const { animating, awaitingServer } = flags;

    const game = room?.game;
    const isMyTurn =
        room?.status === "playing" &&
        game?.phase === "playing" &&
        game.currentPlayerId === room.viewerId;
    const ready = isMyTurn && !animating && !awaitingServer;
    const canDraw = ready && game?.turnStage === "draw";

    return {
        canDiscard: ready && game?.turnStage === "discard",
        canDraw,
        canKnock: canDraw && game?.knockerId === undefined,
        isMyTurn,
        lockedCardId:
            game?.drawn?.source === "discard" ? game.drawn.cardId : undefined,
    };
};

export type { TableControls };
export { getControls };
