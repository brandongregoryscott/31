import type { PlayerView } from "@31/engine";
import type { RoomView } from "@31/protocol";
import type { CSSProperties } from "react";
import { first, isEmpty, sortBy } from "lodash-es";
import { CLOSE_REASON_MESSAGES } from "../messages";
import { GameOverActions } from "./game-over-actions";
import { MiniCard } from "./mini-card";
import { NextRoundCountdown } from "./next-round-countdown";
import { Window } from "./window";

type RoundResultsProps = {
    // Height of the screen in art pixels
    height: number;
    room: RoomView;
};

const FULL_ROW_HEIGHT = 28;

// The menu bar, title bar and footer
const HEIGHT_WITHOUT_ROWS = 84;

const RoundResults = (props: RoundResultsProps) => {
    const { height, room } = props;

    const { game } = room;
    const result = game?.lastRoundResult;

    if (game === undefined || result === undefined) {
        return null;
    }

    const finished = room.status === "finished" || game.phase === "gameOver";
    const rows = sortBy(
        game.players.filter((player) => result.hands[player.id] !== undefined),
        (player) => -(result.scores[player.id] ?? 0)
    );
    const dense = rows.length * FULL_ROW_HEIGHT > height - HEIGHT_WITHOUT_ROWS;

    return (
        <div className="overlay">
            <Window
                active={true}
                className={dense ? "results dense" : "results"}
                title={title(room)}>
                {room.closeReason !== undefined && (
                    <p>{CLOSE_REASON_MESSAGES[room.closeReason]}</p>
                )}
                <table>
                    <tbody>
                        {rows.map((player, index) => {
                            const change = result.chipChanges[player.id];

                            return (
                                <tr
                                    key={player.id}
                                    style={{ "--row": index } as CSSProperties}>
                                    <th scope="row">
                                        <span className="result-name">
                                            {playerName(room, player)}
                                        </span>
                                        <span className="result-chips">
                                            {player.eliminated
                                                ? "Out"
                                                : `${player.chips} left`}
                                            {player.id === result.knockerId &&
                                                ", knocked"}
                                        </span>
                                    </th>
                                    <td className="result-cards">
                                        {result.hands[player.id]?.map(
                                            (card) => (
                                                <MiniCard
                                                    card={card}
                                                    key={card.id}
                                                />
                                            )
                                        )}
                                    </td>
                                    <td className="result-score">
                                        {result.scores[player.id]}
                                    </td>
                                    <td className="result-change">
                                        {change !== undefined && (
                                            <span>{change}</span>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
                <footer className="results-footer">
                    {finished ? (
                        <GameOverActions room={room} />
                    ) : (
                        <NextRoundCountdown nextRoundAt={room.nextRoundAt} />
                    )}
                </footer>
            </Window>
        </div>
    );
};

const playerName = (room: RoomView, player: PlayerView) =>
    player.id === room.viewerId ? "You" : player.name;

const title = (room: RoomView) => {
    const { game } = room;
    const winners =
        game?.players
            .filter((player) => game.winnerIds.includes(player.id))
            .map((player) => playerName(room, player)) ?? [];

    if (!isEmpty(winners)) {
        const plural = winners.length > 1 || first(winners) === "You";

        return `${winners.join(" & ")} ${plural ? "win" : "wins"}!`;
    }

    if (room.status === "finished") {
        return "Game over";
    }

    return game?.lastRoundResult?.reason === "thirtyOne"
        ? "31!"
        : `Round ${game?.round ?? ""}`;
};

export { RoundResults };
