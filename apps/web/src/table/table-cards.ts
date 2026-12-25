import type { Card } from "@31/engine";
import type { gsap } from "gsap";
import { Container } from "pixi.js";
import type { CardTextures } from "./card-textures";
import type { Point, SeatLayout, TableLayout } from "./table-layout";
import { CardSprite } from "./card-sprite";
import { destroyChildren } from "./destroy-children";
import { makeButton } from "./make-button";
import { MOVE_SECONDS } from "./move-seconds";
import { SELECT_RAISE, slotPosition } from "./table-layout";

// The cards on the table, and where each one belongs.
class TableCards {
    readonly #onHandCardTap: (cardId: string) => void;

    readonly #textures: CardTextures;

    readonly hands = new Map<string, CardSprite[]>();

    readonly layer = new Container();

    discardTop?: CardSprite;

    layout?: TableLayout;

    selectedCardId?: string;

    viewerId?: string;

    constructor(
        textures: CardTextures,
        onHandCardTap: (cardId: string) => void
    ) {
        this.#textures = textures;
        this.#onHandCardTap = onHandCardTap;
    }

    arrangeHand(timeline: gsap.core.Timeline, playerId: string, at: number) {
        const seat = this.layout?.seats.get(playerId);
        const hand = this.hands.get(playerId) ?? [];

        if (seat === undefined) {
            return;
        }

        hand.forEach((sprite, index) => {
            const target = this.handTarget(seat, sprite, index, hand.length);

            timeline.to(
                sprite,
                {
                    duration: MOVE_SECONDS,
                    ease: "power2.out",
                    x: target.x,
                    y: target.y,
                },
                at
            );

            timeline.call(
                () => this.settle(sprite, seat),
                undefined,
                at + MOVE_SECONDS
            );
        });
    }

    clear() {
        for (const hand of this.hands.values()) {
            for (const sprite of hand) {
                sprite.destroy();
            }
        }

        this.hands.clear();
        this.discardTop = undefined;
        destroyChildren(this.layer);
    }

    create(card: Card | undefined, ownerId: string): CardSprite {
        const sprite = new CardSprite(this.#textures, card);

        if (ownerId === this.viewerId) {
            this.makeTappable(sprite);
        }

        this.layer.addChild(sprite);

        return sprite;
    }

    createPileCard(card: Card | undefined): CardSprite {
        const sprite = new CardSprite(this.#textures, card);
        const { layout } = this;

        if (layout !== undefined) {
            sprite.position.set(layout.discard.x, layout.discard.y);
        }

        this.layer.addChild(sprite);

        return sprite;
    }

    handTarget(
        seat: SeatLayout,
        sprite: CardSprite,
        index: number,
        count: number
    ): Point {
        const slot = slotPosition(seat, index, count);
        const raised =
            seat.isViewer &&
            sprite.card !== undefined &&
            sprite.card.id === this.selectedCardId;

        return { x: slot.x, y: slot.y - (raised ? SELECT_RAISE : 0) };
    }

    makeTappable(sprite: CardSprite) {
        sprite.removeAllListeners("pointertap");

        makeButton(sprite, () => {
            if (sprite.card !== undefined) {
                this.#onHandCardTap(sprite.card.id);
            }
        });
    }

    moveToDeck(sprite: CardSprite) {
        const { layout } = this;

        if (layout !== undefined) {
            sprite.position.set(layout.deck.x, layout.deck.y);
        }
    }

    placeHand(playerId: string) {
        const seat = this.layout?.seats.get(playerId);
        const hand = this.hands.get(playerId) ?? [];

        if (seat === undefined) {
            return;
        }

        hand.forEach((sprite, index) => {
            const target = this.handTarget(seat, sprite, index, hand.length);

            sprite.position.set(target.x, target.y);
            this.settle(sprite, seat);
        });
    }

    // A card at rest: small in an opponent's window, or hidden if the window is
    // too small to show cards.
    settle(sprite: CardSprite, seat: SeatLayout) {
        const selected =
            sprite.card !== undefined && sprite.card.id === this.selectedCardId;

        sprite.visible = seat.showCards;

        if (!seat.isViewer) {
            sprite.setLook("small");

            return;
        }

        sprite.setLook(selected ? "selected" : "large");
    }
}

export { TableCards };
