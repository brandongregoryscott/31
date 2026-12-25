import { isEmpty } from "lodash-es";
import type { Card } from "./card";
import type { GameState, PlayerState } from "./game-state";
import { parseCardId } from "./card";

type TestStateOptions = {
    deck?: string;
    discard?: string;
    players: TestPlayer[];
} & Partial<Omit<GameState, "deck" | "discard" | "players">>;

type TestPlayer = {
    chips?: number;
    eliminated?: boolean;
    hand: string;
    id: string;
};

const cards = (ids: string): Card[] =>
    ids
        .split(" ")
        .filter((id) => !isEmpty(id))
        .map((id) => {
            const card = parseCardId(id);

            if (card === undefined) {
                throw new Error(`Invalid card id ${id}`);
            }

            return card;
        });

const card = (id: string): Card => {
    const [parsed] = cards(id);

    if (parsed === undefined) {
        throw new Error(`Invalid card id ${id}`);
    }

    return parsed;
};

const buildState = (parameter: TestStateOptions): GameState => {
    const { deck = "", discard = "", players, ...rest } = parameter;

    return {
        currentPlayerIndex: 0,
        dealerIndex: players.length - 1,
        deck: cards(deck),
        discard: cards(discard),
        phase: "playing",
        players: players.map((player): PlayerState => ({
            chips: player.chips ?? 3,
            eliminated: player.eliminated ?? false,
            hand: cards(player.hand),
            id: player.id,
            name: player.id,
        })),
        rngState: 1,
        round: 1,
        settings: { startingChips: 3 },
        turnStage: "draw",
        winnerIds: [],
        ...rest,
    };
};

export { buildState, card, cards };
