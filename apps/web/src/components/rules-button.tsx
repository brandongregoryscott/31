import {
    MAX_PLAYERS,
    MIN_PLAYERS,
    THIRTY_ONE,
    THREE_OF_A_KIND_SCORE,
} from "@31/engine";
import { useRef } from "react";
import { Dialog } from "./dialog";

const RulesButton = () => {
    const dialogRef = useRef<HTMLDialogElement>(null);

    const handleOpen = () => dialogRef.current?.showModal();

    const handleClose = () => dialogRef.current?.close();

    return (
        <>
            <button className="menu-item" onClick={handleOpen} type="button">
                Rules
            </button>
            <Dialog
                actions={
                    <button
                        className="button default"
                        onClick={handleClose}
                        type="button">
                        OK
                    </button>
                }
                dialogRef={dialogRef}
                title="Rules">
                <p>
                    Get as close to {THIRTY_ONE} as you can in one suit. The
                    lowest hand each round loses chips, and the last player with
                    chips wins. {MIN_PLAYERS}–{MAX_PLAYERS} players, 3 cards
                    each.
                </p>
                <h3>Scoring</h3>
                <ul>
                    <li>
                        A hand is worth the total of its best suit. Aces are 11,
                        face cards 10, and number cards their value. A♠ K♠ 5♥ is
                        21.
                    </li>
                    <li>
                        Three of a kind is {THREE_OF_A_KIND_SCORE}, in any
                        suits.
                    </li>
                    <li>
                        {THIRTY_ONE} is an ace and two 10-value cards of the
                        same suit, the best hand there is.
                    </li>
                </ul>
                <h3>Your turn</h3>
                <ul>
                    <li>
                        Draw from the deck or take the top discard, then discard
                        a card. You can't discard the card you just took from
                        the discard pile.
                    </li>
                    <li>
                        Or knock instead of drawing. Everyone else gets one more
                        turn, then all hands are revealed.
                    </li>
                    <li>
                        If the turn timer runs out, you draw from the deck and
                        discard that card.
                    </li>
                </ul>
                <h3>Losing chips</h3>
                <ul>
                    <li>
                        The lowest hand loses 1 chip, or 2 if it's the knocker.
                        Everyone tied for lowest loses.
                    </li>
                    <li>
                        Getting {THIRTY_ONE} ends the round right away, even on
                        the deal, and everyone else loses 1 chip.
                    </li>
                    <li>
                        At 0 chips you're out. If everyone left goes out at
                        once, they share the win.
                    </li>
                </ul>
            </Dialog>
        </>
    );
};

export { RulesButton };
