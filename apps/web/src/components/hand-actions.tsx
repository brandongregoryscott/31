import type { Card, GameView } from "@31/engine";
import type { TableControls } from "../get-controls";
import { TableActions } from "../table-actions";
import { SuitSymbol } from "./suit-symbol";

type HandActionsProps = {
    controls: TableControls;
    game: GameView;
    selected?: Card;
};

const HandActions = (props: HandActionsProps) => {
    const { controls, game, selected } = props;

    if (game.turnStage === "draw") {
        return (
            <div className="hand-actions">
                <button
                    className="button"
                    disabled={!controls.canDraw}
                    onClick={handleDraw}
                    type="button">
                    Draw
                </button>
                {game.discardTop !== undefined && (
                    <button
                        className="button"
                        disabled={!controls.canDraw}
                        onClick={handleTake}
                        type="button">
                        Take {game.discardTop.rank}
                        <SuitSymbol suit={game.discardTop.suit} />
                    </button>
                )}
                {game.knockerId === undefined && (
                    <button
                        className="button"
                        disabled={!controls.canKnock}
                        onClick={handleKnock}
                        type="button">
                        Knock
                    </button>
                )}
            </div>
        );
    }

    return (
        <div className="hand-actions">
            <button
                className="button"
                disabled={!controls.canDiscard || selected === undefined}
                onClick={handleDiscard}
                type="button">
                {selected === undefined ? (
                    "Pick a card"
                ) : (
                    <>
                        Throw {selected.rank}
                        <SuitSymbol suit={selected.suit} />
                    </>
                )}
            </button>
        </div>
    );
};

const handleDraw = () => TableActions.tapDeck();

const handleTake = () => TableActions.tapDiscardPile();

const handleKnock = () => TableActions.knock();

const handleDiscard = () => TableActions.discardSelected();

export { HandActions };
