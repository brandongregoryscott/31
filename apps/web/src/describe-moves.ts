import type { EventView } from "@31/engine";
import type { RoomView } from "@31/protocol";
import { formatCard } from "./format-card";

// One line for the latest move in a batch. It's replaced by the next move and
// never kept, so players have to watch the table to know who took what.
const describeMoves = (
    events: readonly EventView[],
    room: RoomView
): string | undefined =>
    events
        .map((event) => describeMove(event, room))
        .findLast((text) => text !== undefined);

const describeMove = (event: EventView, room: RoomView): string | undefined => {
    switch (event.type) {
        case "discarded":
            return `${subject(room, event.playerId, "throw")} the ${formatCard(event.card)}.`;
        case "drewFromDeck":
            return event.card === undefined
                ? `${subject(room, event.playerId, "draw")} from the deck.`
                : `You drew the ${formatCard(event.card)}.`;
        case "drewFromDiscard":
            return `${subject(room, event.playerId, "take")} the ${formatCard(event.card)}.`;
        case "knocked":
            return `${subject(room, event.playerId, "knock")}! Everyone else gets one more turn.`;
        case "roundStarted":
            return `Round ${event.round}. Three cards each.`;
        default:
            return undefined;
    }
};

const subject = (room: RoomView, playerId: string, verb: string) => {
    if (playerId === room.viewerId) {
        return `You ${verb}`;
    }

    const name = room.game?.players.find(
        (player) => player.id === playerId
    )?.name;

    return `${name ?? "Someone"} ${verb}s`;
};

export { describeMoves };
