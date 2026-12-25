import type { RoomView } from "@31/protocol";
import type { SeatLayout } from "../table/table-layout";
import { getControls } from "../get-controls";
import { summarizeHand } from "../hand-summary";
import { place } from "../table/place";
import { useSession } from "../use-session";
import { Chips } from "./chips";
import { HandActions } from "./hand-actions";
import { SuitSymbol } from "./suit-symbol";

type HandControlsProps = {
    room: RoomView;
    seat: SeatLayout;
};

const CHIPS_WIDTH = 70;

// What the viewer reads and presses in their own window, on top of the cards.
const HandControls = (props: HandControlsProps) => {
    const { room, seat } = props;

    const animating = useSession((state) => state.animating);
    const awaitingServer = useSession((state) => state.awaitingServer);
    const moveText = useSession((state) => state.moveText);
    const selectedCardId = useSession((state) => state.selectedCardId);
    const { game } = room;
    const viewer = game?.players.find(({ id }) => id === room.viewerId);

    if (game === undefined || viewer === undefined) {
        return null;
    }

    const controls = getControls(room, { animating, awaitingServer });
    const summary = summarizeHand(game.hand, selectedCardId);
    const selected = game.hand.find((card) => card.id === selectedCardId);

    return (
        <div className="hand-controls" style={place(seat.window)}>
            <p className="hand-total">
                {summary !== undefined &&
                    `${selected === undefined ? "Total" : "Keeps"} ${summary.total} `}
                {summary?.suit !== undefined && (
                    <SuitSymbol suit={summary.suit} />
                )}
            </p>
            <div className="hand-chips">
                <span>Your chips</span>
                <Chips count={viewer.chips} width={CHIPS_WIDTH} />
            </div>
            {controls.isMyTurn ? (
                <HandActions
                    controls={controls}
                    game={game}
                    selected={selected}
                />
            ) : (
                <p className="hand-message" role="status">
                    {viewer.eliminated
                        ? "You're out. You can watch the rest."
                        : (moveText ?? waitingText(room))}
                </p>
            )}
        </div>
    );
};

const waitingText = (room: RoomView) => {
    const { game } = room;

    const current = game?.players.find(({ id }) => id === game.currentPlayerId);

    return current === undefined ? "" : `${current.name}'s turn.`;
};

export { HandControls };
