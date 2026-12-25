import type { Card } from "@31/engine";
import type { Renderer, Texture } from "pixi.js";
import { Graphics, Rectangle } from "pixi.js";
import type { Bitmap } from "./card-art";
import { isRedSuit } from "../format-card";
import { CARD_ART } from "./card-art";
import { CARD_HEIGHT, CARD_WIDTH } from "./table-layout";

type CardLook = "large" | "selected" | "small";

type Palette = {
    ink: number;
    paper: number;
};

const INK = 0x141414;

const PAPER = 0xf2f2ea;

// The same red as --red in styles.css
const RED = 0xc8102e;

const SMALL_WIDTH = 11;

const SMALL_HEIGHT = 15;

// Room around the card for its shadow, equal on every side so it stays centered.
const MARGIN = 1;

class CardTextures {
    readonly #cache = new Map<string, Texture>();

    readonly #renderer: Renderer;

    constructor(renderer: Renderer) {
        this.#renderer = renderer;
    }

    back(look: CardLook): Texture {
        return look === "small"
            ? this.#get("back-small", SMALL_WIDTH, SMALL_HEIGHT, () =>
                  drawBack(SMALL_WIDTH, SMALL_HEIGHT, 2)
              )
            : this.#get("back", CARD_WIDTH, CARD_HEIGHT, () =>
                  drawBack(CARD_WIDTH, CARD_HEIGHT, 3)
              );
    }

    destroy() {
        for (const texture of this.#cache.values()) {
            texture.destroy(true);
        }

        this.#cache.clear();
    }

    face(card: Card, look: CardLook): Texture {
        const selected = look === "selected";

        return this.#get(
            `${card.id}${selected ? "-selected" : ""}`,
            CARD_WIDTH,
            CARD_HEIGHT,
            () => drawFace(card, facePalette(card, selected))
        );
    }

    #get(
        key: string,
        width: number,
        height: number,
        draw: () => Graphics
    ): Texture {
        const cached = this.#cache.get(key);

        if (cached !== undefined) {
            return cached;
        }

        const graphics = draw();
        const texture = this.#renderer.generateTexture({
            antialias: false,
            frame: new Rectangle(
                -MARGIN,
                -MARGIN,
                width + MARGIN * 2,
                height + MARGIN * 2
            ),
            resolution: 1,
            target: graphics,
            textureSourceOptions: { scaleMode: "nearest" },
        });

        graphics.destroy();
        this.#cache.set(key, texture);

        return texture;
    }
}

// A selected card swaps its colors.
const facePalette = (card: Card, selected: boolean): Palette => {
    const color = isRedSuit(card.suit) ? RED : INK;

    return selected
        ? { ink: PAPER, paper: color }
        : { ink: color, paper: PAPER };
};

const drawFace = (card: Card, palette: Palette): Graphics => {
    const { ink, paper } = palette;

    const graphics = new Graphics();
    const court = CARD_ART.COURTS[card.rank];

    cutRect(graphics, 1, 1, CARD_WIDTH, CARD_HEIGHT, INK);
    cutRect(graphics, 0, 0, CARD_WIDTH, CARD_HEIGHT, INK);
    cutRect(graphics, 1, 1, CARD_WIDTH - 2, CARD_HEIGHT - 2, paper);
    drawBitmap(graphics, CARD_ART.RANK_GLYPHS[card.rank], 4, 4, ink);
    drawBitmap(graphics, CARD_ART.SMALL_SUITS[card.suit], 4, 14, ink);

    if (court === undefined) {
        drawBitmap(graphics, CARD_ART.LARGE_SUITS[card.suit], 17, 28, ink);
    } else {
        graphics.rect(12, 20, 22, 28).fill(ink);

        for (const [left, top, width, height, tone] of court) {
            graphics
                .rect(13 + left, 23 + top, width, height)
                .fill(tone === "ink" ? ink : paper);
        }
    }

    return graphics;
};

const drawBack = (width: number, height: number, inset: number): Graphics => {
    const graphics = new Graphics();

    cutRect(graphics, 0, 0, width, height, INK);
    cutRect(graphics, 1, 1, width - 2, height - 2, PAPER);

    for (let row = inset; row < height - inset; row++) {
        for (let column = inset; column < width - inset; column++) {
            if (
                (column + row) % 4 === 0 ||
                (column - row + height * 4) % 4 === 0
            ) {
                graphics.rect(column, row, 1, 1).fill(INK);
            }
        }
    }

    return graphics;
};

const drawBitmap = (
    graphics: Graphics,
    bitmap: Bitmap,
    left: number,
    top: number,
    color: number
) => {
    bitmap.forEach((pixels, row) => {
        [...pixels].forEach((pixel, column) => {
            if (pixel === "#") {
                graphics.rect(left + column, top + row, 1, 1).fill(color);
            }
        });
    });
};

// A rectangle with its corner pixels cut off.
const cutRect = (
    graphics: Graphics,
    left: number,
    top: number,
    width: number,
    height: number,
    color: number
) => {
    graphics
        .rect(left + 1, top, width - 2, height)
        .fill(color)
        .rect(left, top + 1, width, height - 2)
        .fill(color);
};

export type { CardLook };
export { CardTextures, INK, PAPER };
