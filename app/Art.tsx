export default function Art() {
  return (
    <svg className="art" viewBox="0 0 440 230" fill="none" aria-hidden>
      <defs>
        <linearGradient id="paper">
          <stop stopColor="#f5dbac" />
          <stop offset=".12" stopColor="#fff4d6" />
          <stop offset="1" stopColor="#fffdf0" />
        </linearGradient>
        <pattern id="pages" width="6" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 0h6" stroke="#c9aa77" opacity=".42" />
        </pattern>
      </defs>
      <circle cx="256" cy="119" r="106" fill="#f4ce76" opacity=".6" />
      <path d="M0 230Q60 151 181 183T440 111V230" fill="#a4d9c7" />
      <path d="M156 230Q266 204 321 168T440 156V230" fill="#65b6a7" />
      <path
        d="M14 65q48-53 83-12t-4 23q-12-23 60-37"
        stroke="#348e85"
        strokeDasharray="4 5"
        strokeWidth="1.6"
      />
      <g transform="translate(132 17) rotate(-9)">
        <path fill="#fff" d="M0 11L67 0 27 36l-7-15Z" />
        <path d="M20 21L67 0 25 25l-3 10Z" fill="#4d978f" />
      </g>
      <g transform="translate(302 18)">
        <path
          d="M33 154Q27 75 67 24M35 134Q58 85 105 73M33 119Q25 88 4 69"
          stroke="#205f59"
          strokeWidth="4"
        />
        {[
          [62, 33, 37],
          [40, 65, -35],
          [64, 72, 61],
          [87, 90, 44],
          [102, 110, 71],
          [15, 85, -32],
          [15, 116, -63],
          [49, 104, 13],
        ].map(([x, y, a], i) => (
          <ellipse
            key={i}
            cx={x}
            cy={y}
            rx="11"
            ry="26"
            transform={"rotate(" + a + " " + x + " " + y + ")"}
            fill={["#228776", "#155c58", "#369f85"][i % 3]}
          />
        ))}
        <path d="M2 127h75l-10 68q-28 8-56 0Z" fill="#ce7047" />
        <rect x="-3" y="124" width="84" height="14" rx="5" fill="#e58a54" />
        <path d="M45 139h29l-9 55-20 4Z" fill="#a94d37" opacity=".4" />
      </g>
      <ellipse cx="226" cy="214" rx="175" ry="9" fill="#12524e" opacity=".16" />
      {[
        ["#173f54", 98, 177, 222, 36],
        ["#ce7644", 79, 145, 211, 31],
        ["#277e77", 109, 114, 194, 30],
      ].map(([fill, x, y, w, h], i) => (
        <g key={i} transform={"translate(" + x + " " + y + ")"}>
          <rect width={w} height={h} fill={String(fill)} rx="6" />
          <rect
            x={Number(w) * 0.45}
            y="4"
            width={Number(w) * 0.55}
            height={Number(h) - 8}
            rx="4"
            fill="url(#paper)"
          />
          <rect
            x={Number(w) * 0.45}
            y="4"
            width={Number(w) * 0.55}
            height={Number(h) - 8}
            fill="url(#pages)"
          />
          <path
            d={"M12 2v" + (Number(h) - 4) + "M17 2v" + (Number(h) - 4)}
            stroke="#ffcd7b"
            strokeWidth="2"
          />
        </g>
      ))}
      <path
        d="M88 70q49-8 109 30 53-35 110-31l-13 43-97 6-89-6Z"
        fill="#214a59"
      />
      <path
        d="M83 65q49-8 114 31 57-40 115-31l-19 42q-57-4-96 9-62-14-91-9Z"
        fill="url(#paper)"
      />
      <path d="M197 96q42-44 100-41l-11 43q-57-3-89 18" fill="#fff9e6" />
      <path d="M197 96Q152 51 97 55l13 42q58 1 87 19" fill="#f5d99f" />
      <path d="M197 96Q159 45 110 48l9 45q49 0 78 23" fill="#fff9e7" />
      <path d="M197 96Q216 59 270 43l1 45q-48 6-74 28" fill="url(#paper)" />
      <path d="M172 114v43l-9-8-10 8v-47" fill="#e6ac3f" />
      <g fill="#fff">
        <path d="M70 98l4 10 10 4-10 4-4 10-4-10-10-4 10-4Z" />
        <path d="M308 20l3 7 7 3-7 3-3 7-3-7-7-3 7-3Z" />
      </g>
    </svg>
  );
}
