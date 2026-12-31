
import type { CSSProperties } from "react";

export interface FireworkEvent {
  id: string;
  name: string;
  color: string;
  x: number;
  y: number;
}

interface Props {
  fireworks: FireworkEvent[];
}

export default function Fireworks({ fireworks }: Props) {
  return (
    <div className="fireworks-layer">
      {fireworks.map((firework) => {
        // Give each firework a different burst pattern.
        const hash = firework.id
          .split("")
          .reduce((total, char) => total + char.charCodeAt(0), 0);

        const pattern = hash % 3;

        const particles = Array.from({ length: 28 }, (_, i) => {
          const angle = (360 / 28) * i + (hash % 30);

          let distance: number;

          if (pattern === 0) {
            distance = 65 + (i % 5) * 9;
          } else if (pattern === 1) {
            distance = i % 2 === 0 ? 115 : 60;
          } else {
            distance = 55 + ((i * 17) % 75);
          }

          const particleStyle = {
            "--angle": `${angle}deg`,
            "--travel": `-${distance}px`,
            "--duration": `${1.3 + (i % 5) * 0.12}s`,
            "--particle-size": `${3 + (i % 3)}px`,
            animationDelay: `${(i % 4) * 25}ms`,
          } as CSSProperties;

          return (
            <div
              key={i}
              className="firework-particle"
              style={particleStyle}
            />
          );
        });

        return (
          <div
            key={firework.id}
            className="firework"
            style={
              {
                left: `${firework.x}%`,
                top: `${firework.y}%`,
                "--firework-color": firework.color,
              } as CSSProperties
            }
          >
            <div className="firework-core" />

            {particles}

            <span className="firework-name">
              {firework.name}
            </span>
          </div>
        );
      })}
    </div>
  );
}
