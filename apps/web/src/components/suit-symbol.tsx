import type { Suit } from "@31/engine";
import { isRedSuit, SUIT_SYMBOLS } from "../format-card";

type SuitSymbolProps = {
    suit: Suit;
};

const SuitSymbol = (props: SuitSymbolProps) => {
    const { suit } = props;

    return (
        <span className={isRedSuit(suit) ? "red" : undefined}>
            {SUIT_SYMBOLS[suit]}
        </span>
    );
};

export { SuitSymbol };
