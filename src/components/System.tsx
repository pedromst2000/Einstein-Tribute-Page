import React from "react";

type Orbit = {
  /** Orbit diameter, % of the system width */
  diameter: number;
  /** Atom diameter, % of the system width */
  atomSize: number;
  /** Starting angle (clockwise from the top) taken from the Figma positions */
  startAngle: number;
  /** Seconds per revolution - outer orbits are slower */
  duration: number;
  orbitClass: string;
  atomClass: string;
};

// Values measured from the Figma "System" component (263 × 260)
const ORBITS: Orbit[] = [
  {
    diameter: 53.5,
    atomSize: 3.6,
    startAngle: 106,
    duration: 10,
    orbitClass: "border-amber-500/45",
    atomClass: "system-atom-amber",
  },
  {
    diameter: 76.5,
    atomSize: 4.6,
    startAngle: 29,
    duration: 16,
    orbitClass: "border-blue-500/45",
    atomClass: "system-atom-blue",
  },
  {
    diameter: 99.6,
    atomSize: 5.4,
    startAngle: 280,
    duration: 24,
    orbitClass: "border-violet-600/50",
    atomClass: "system-atom-purple",
  },
];

type SystemProps = {
  /** Accessible description (translated) */
  label: string;
  /** Width classes - the system is always square */
  className?: string;
};

/**
 * System Component (Figma: System)
 * Three colored atoms in translation around a white "sun".
 * Orbits are pure CSS rotations (GPU-friendly) and stop for reduced-motion users.
 */
const System: React.FC<SystemProps> = ({ label, className = "" }) => {
  return (
    <div
      role="img"
      aria-label={label}
      className={`relative aspect-square ${className}`}
    >
      {ORBITS.map((orbit) => (
        <div
          key={orbit.atomClass}
          className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border ${orbit.orbitClass}`}
          style={{ width: `${orbit.diameter}%`, height: `${orbit.diameter}%` }}
        >
          <div
            className="orbit absolute inset-0"
            style={
              {
                "--start-angle": `${orbit.startAngle}deg`,
                "--orbit-duration": `${orbit.duration}s`,
                transform: `rotate(${orbit.startAngle}deg)`,
              } as React.CSSProperties
            }
          >
            <span
              className={`${orbit.atomClass} absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full`}
              style={{
                width: `${(orbit.atomSize / orbit.diameter) * 100}%`,
                height: `${(orbit.atomSize / orbit.diameter) * 100}%`,
              }}
            />
          </div>
        </div>
      ))}

      {/* Sun */}
      <span className="sun absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 size-[11.5%] rounded-full bg-white" />
    </div>
  );
};

export default System;
