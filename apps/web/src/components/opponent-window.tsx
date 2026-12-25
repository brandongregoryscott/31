import type { GameView, PlayerView } from "@31/engine";
import type { CSSProperties } from "react";
import type { SeatLayout } from "../table/table-layout";
import { artPixels, place } from "../table/place";
import { Chips } from "./chips";
import { Window } from "./window";

type OpponentWindowProps = {
    connected: boolean;
    game: GameView;
    player: PlayerView;
    seat: SeatLayout;
};

type OpponentStatusOptions = Pick<
    OpponentWindowProps,
    "connected" | "game" | "player"
>;

const CHIPS_MARGIN = 6;

// From the middle card to the first chip
const CHIPS_OFFSET = 15;

const OpponentWindow = (props: OpponentWindowProps) => {
    const { game, player, seat } = props;

    const chipsX = seat.center.x - seat.window.x + CHIPS_OFFSET;
    const status = opponentStatus(props);

    return (
        <Window
            active={
                game.phase === "playing" && game.currentPlayerId === player.id
            }
            className={seat.showCards ? "opponent with-cards" : "opponent"}
            style={
                {
                    ...place(seat.window),
                    "--chips-x": artPixels(chipsX),
                } as CSSProperties
            }
            title={player.name}>
            <div className="opponent-chips">
                {player.eliminated ? (
                    <span className={player.handSize > 0 ? "beside-cards" : ""}>
                        Out
                    </span>
                ) : (
                    <Chips
                        count={player.chips}
                        width={
                            seat.window.width -
                            (seat.showCards
                                ? chipsX + CHIPS_MARGIN / 2
                                : CHIPS_MARGIN)
                        }
                    />
                )}
            </div>
            {status !== undefined && (
                <p
                    className={
                        status === "Knocked"
                            ? "opponent-status knocked"
                            : "opponent-status"
                    }>
                    {status}
                </p>
            )}
        </Window>
    );
};

const opponentStatus = (options: OpponentStatusOptions) => {
    const { connected, game, player } = options;

    if (player.id === game.knockerId) {
        return "Knocked";
    }

    return connected || player.eliminated ? undefined : "Away";
};

export { OpponentWindow };
