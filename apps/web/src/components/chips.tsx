import { range } from "lodash-es";

type ChipsProps = {
    count: number;
    // Room for the row, in art pixels. A longer row becomes one chip and a number.
    width: number;
};

const CHIP_WIDTH = 7;

const Chips = (props: ChipsProps) => {
    const { count, width } = props;

    const fits = count * CHIP_WIDTH <= width;

    return (
        <span
            aria-label={count === 1 ? "1 chip" : `${count} chips`}
            className="chips"
            role="img">
            {range(fits ? count : 1).map((index) => (
                <i className="chip" key={index} />
            ))}
            {!fits && `x${count}`}
        </span>
    );
};

export { Chips };
