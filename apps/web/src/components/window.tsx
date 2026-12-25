import type { CSSProperties, ReactNode } from "react";

type WindowProps = {
    active?: boolean;
    children?: ReactNode;
    className?: string;
    style?: CSSProperties;
    title: string;
};

// A titled window. The active one has stripes in its title bar.
const Window = (props: WindowProps) => {
    const { active = false, children, className = "", style, title } = props;

    return (
        <section
            aria-label={title}
            className={`window ${active ? "active" : ""} ${className}`}
            style={style}>
            <header className="window-bar">
                <h2>{title}</h2>
            </header>
            <div className="window-body">{children}</div>
        </section>
    );
};

export { Window };
