import type { PlayerView } from "@31/engine";
import type { RoomView } from "@31/protocol";
import type { Point, Rect, TableLayout } from "../table/table-layout";
import { getControls } from "../get-controls";
import { at, place } from "../table/place";
import { CARD_HEIGHT, CARD_WIDTH, deckStackWidth } from "../table/table-layout";
import { useSession } from "../use-session";
import { OpponentWindow } from "./opponent-window";
import { Window } from "./window";

type TableWindowsProps = {
    layout: TableLayout;
    room: RoomView;
};

const PILE_FRAME_GAP = 3;

// Everything on the table that sits behind the cards.
const TableWindows = (props: TableWindowsProps) => {
    const { layout, room } = props;

    const animating = useSession((state) => state.animating);
    const awaitingServer = useSession((state) => state.awaitingServer);
    const { game } = room;
    const viewerSeat = layout.seats.get(room.viewerId);

    if (game === undefined) {
        return null;
    }

    const { canDraw, isMyTurn } = getControls(room, {
        animating,
        awaitingServer,
    });
    const knocker = game.players.find((player) => player.id === game.knockerId);

    return (
        <>
            {game.players.map((player) => {
                const seat = layout.seats.get(player.id);

                return seat === undefined || seat.isViewer ? null : (
                    <OpponentWindow
                        connected={
                            room.seats.find(({ id }) => id === player.id)
                                ?.connected ?? false
                        }
                        game={game}
                        key={player.id}
                        player={player}
                        seat={seat}
                    />
                );
            })}
            <Window
                active={knocker !== undefined}
                style={place(layout.table)}
                title={tableTitle(room, knocker)}
            />
            <p className="caption deck-caption" style={at(layout.deck)}>
                Deck <span>{game.deckSize}</span>
            </p>
            <p className="caption discard-caption" style={at(layout.discard)}>
                Discard
            </p>
            {canDraw &&
                [
                    pileFrame(layout.deck, deckStackWidth(game.deckSize)),
                    pileFrame(layout.discard),
                ].map((frame) => (
                    <div
                        className="pile-frame"
                        key={frame.x}
                        style={place(frame)}
                    />
                ))}
            {viewerSeat !== undefined && (
                <Window
                    active={isMyTurn}
                    style={place(viewerSeat.window)}
                    title="Your hand"
                />
            )}
        </>
    );
};

const tableTitle = (room: RoomView, knocker: PlayerView | undefined) => {
    if (knocker === undefined) {
        return "Table";
    }

    return knocker.id === room.viewerId
        ? "You knocked"
        : `${knocker.name} knocked`;
};

const pileFrame = (pile: Point, stackWidth = 0): Rect => {
    const { x, y } = pile;

    return {
        height: CARD_HEIGHT + PILE_FRAME_GAP * 2,
        width: CARD_WIDTH + stackWidth + PILE_FRAME_GAP * 2,
        x: x - CARD_WIDTH / 2 - PILE_FRAME_GAP,
        y: y - CARD_HEIGHT / 2 - PILE_FRAME_GAP,
    };
};

export { TableWindows };
