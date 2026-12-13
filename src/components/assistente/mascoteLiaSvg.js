// Personagem da Lia: consultor de sistemas com polo M Louzeiro, cracha e tablet.

export const MASCOTE_LIA_SVG = `
<svg class="lia-svg" viewBox="0 0 180 210" aria-hidden="true">
  <ellipse class="lia-shadow" cx="90" cy="204" rx="45" ry="6"/>

  <g class="lia-corpo">
    <rect x="81" y="80" width="18" height="28" rx="9" fill="#dda87f"/>

    <g class="lia-braco lia-braco-dir">
      <path d="M56 118 Q42 124 38 142 L30 158 L46 163 L54 144 Q58 132 64 126 Z" fill="#1e456b"/>
      <path d="M29 149 L46 155 L42 167 L25 160 Z" fill="#f79521"/>
      <rect x="21" y="104" width="13" height="58" rx="6.5" fill="#f3c8a2" transform="rotate(-14 27 133)"/>
      <rect x="10" y="78" width="4.8" height="20" rx="2.4" fill="#f3c8a2" transform="rotate(-10 12 97)"/>
      <rect x="15.8" y="74" width="4.8" height="24" rx="2.4" fill="#f3c8a2" transform="rotate(-4 18 97)"/>
      <rect x="21.6" y="74" width="4.8" height="24" rx="2.4" fill="#f3c8a2" transform="rotate(3 24 97)"/>
      <rect x="27.4" y="78" width="4.8" height="20" rx="2.4" fill="#f3c8a2" transform="rotate(9 30 97)"/>
      <rect x="6" y="90" width="4.6" height="15" rx="2.3" fill="#f3c8a2" transform="rotate(50 8 97)"/>
      <ellipse cx="21" cy="99" rx="9" ry="10.5" fill="#f3c8a2" transform="rotate(-12 21 99)"/>
    </g>

    <g class="lia-braco lia-braco-esq">
      <path d="M124 118 Q140 126 143 144 L150 160 L134 164 L126 145 Q122 132 116 126 Z" fill="#1e456b"/>
      <path d="M134 152 L150 157 L146 168 L130 163 Z" fill="#29b6e6"/>
      <rect x="132" y="156" width="13" height="40" rx="6.5" fill="#f3c8a2" transform="rotate(-24 138 176)"/>
      <ellipse cx="124" cy="189" rx="8" ry="6" fill="#f3c8a2" transform="rotate(-18 124 189)"/>
    </g>

    <path d="M48 210 L48 154 Q48 118 68 110 L112 110 Q132 118 132 154 L132 210 Z" fill="#1e456b"/>
    <path d="M48 162 L48 142 Q50 122 66 112 L78 119 Q58 134 56 164 Z" fill="#f79521"/>
    <path d="M132 162 L132 142 Q130 122 114 112 L102 119 Q122 134 124 164 Z" fill="#29b6e6"/>
    <path d="M60 196 Q74 204 90 204 Q106 204 120 196" stroke="#ffffff" stroke-width="1.2" opacity=".06" fill="none"/>

    <path d="M78 110 L90 126 L70 134 L63 116 Z" fill="#0b2038"/>
    <path d="M102 110 L90 126 L110 134 L117 116 Z" fill="#0b2038"/>
    <path d="M90 126 V150" stroke="#071729" stroke-width="2.4" stroke-linecap="round"/>
    <circle cx="90" cy="129" r="1.7" fill="#cfe9f7"/>

    <g transform="translate(103 128)">
      <path d="M0 0 L0 13 M0 0 L5.6 7 M5.6 7 L11.2 0 M11.2 0 L11.2 13" stroke="#7fd7f4" stroke-width="3.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <circle cx="16.5" cy="11" r="1.7" fill="#f7941d"/>
    </g>

    <path d="M80 112 L86 150 M100 112 L94 150" stroke="#1d4a75" stroke-width="2.4" stroke-linecap="round"/>
    <rect x="78" y="148" width="24" height="30" rx="3.5" fill="#f6f9fd" stroke="#c3d3e5" stroke-width="1"/>
    <g transform="translate(84 155)">
      <path d="M0 0 L0 11 M0 0 L5 5.4 M5 5.4 L10 0 M10 0 L10 11" stroke="#1187bd" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    </g>
    <rect x="82" y="171" width="16" height="1.6" rx=".8" fill="#b9c9dc"/>
    <rect x="84" y="174.5" width="12" height="1.2" rx=".6" fill="#d3dfec"/>

    <ellipse cx="61" cy="63" rx="4.6" ry="6.6" fill="#e8b188"/>
    <ellipse cx="119" cy="63" rx="4.6" ry="6.6" fill="#e8b188"/>
    <ellipse class="lia-cabeca" cx="90" cy="60" rx="29" ry="31" fill="#f3c8a2"/>

    <path d="M62 54 Q56 28 76 19 Q94 11 112 21 Q127 30 120 55 Q118 40 108 35 Q96 44 84 41 Q72 39 65 46 Q63 50 62 54 Z" fill="#5e3a1f"/>
    <path d="M68 33 Q76 18 94 19 Q83 25 80 38 Q73 37 68 33 Z" fill="#3c2210" opacity=".55"/>
    <path d="M70 26 Q84 18 100 22" stroke="#a06a3c" stroke-width="2" opacity=".45" fill="none" stroke-linecap="round"/>

    <ellipse cx="74" cy="74" rx="5.2" ry="3" fill="#e8927a" opacity=".35"/>
    <ellipse cx="106" cy="74" rx="5.2" ry="3" fill="#e8927a" opacity=".35"/>

    <g class="lia-olhos">
      <ellipse cx="78" cy="58" rx="6.4" ry="7.2" fill="#ffffff"/>
      <ellipse cx="102" cy="58" rx="6.4" ry="7.2" fill="#ffffff"/>
      <circle cx="78" cy="59" r="3.6" fill="#5b3a20"/>
      <circle cx="102" cy="59" r="3.6" fill="#5b3a20"/>
      <circle cx="78" cy="59" r="1.7" fill="#241305"/>
      <circle cx="102" cy="59" r="1.7" fill="#241305"/>
      <circle cx="76.8" cy="57" r="1.2" fill="#ffffff"/>
      <circle cx="100.8" cy="57" r="1.2" fill="#ffffff"/>
    </g>

    <path d="M70 46 Q78 42 86 46" stroke="#4a2c16" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M94 46 Q102 42 110 46" stroke="#4a2c16" stroke-width="2.4" fill="none" stroke-linecap="round"/>
    <path d="M90 61 Q93 68 89 70" stroke="#d99a72" stroke-width="1.8" fill="none" stroke-linecap="round"/>

    <path d="M80 74 Q90 86 100 74 Q95 82 90 82 Q85 82 80 74 Z" fill="#7c2f33"/>
    <path d="M82 75 Q90 80 98 75 Q94 79 90 79 Q86 79 82 75 Z" fill="#ffffff"/>

    <g transform="rotate(-13 130 176)">
      <rect x="103" y="145" width="54" height="70" rx="6" fill="#0c1726" stroke="#36506b" stroke-width="2"/>
      <rect x="107" y="149" width="46" height="62" rx="3.5" fill="#10314c"/>
      <circle cx="130" cy="148.5" r="1.2" fill="#5f7d99"/>
      <g transform="translate(121 160)">
        <path d="M0 13 L0 0 L7 7 L14 0 L14 13" stroke="#3fc7ee" stroke-width="3" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
        <circle cx="20" cy="12" r="1.8" fill="#f7941d"/>
      </g>
      <rect x="113" y="186" width="34" height="2.4" rx="1.2" fill="#4d79a1"/>
      <rect x="113" y="192" width="24" height="2.4" rx="1.2" fill="#3a5f82"/>
      <rect x="113" y="198" width="30" height="2.4" rx="1.2" fill="#31526f"/>
    </g>

    <ellipse cx="124" cy="188" rx="7.6" ry="5.4" fill="#f3c8a2" transform="rotate(-18 124 188)"/>
    <rect x="118" y="184" width="4" height="9" rx="2" fill="#f3c8a2" transform="rotate(-18 120 188)"/>
  </g>
</svg>`
