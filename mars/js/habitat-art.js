"use strict";
// 火星设施。所有金属、玻璃、种苗与指示灯由矢量路径绘制，插入多个实例时各用自己的渐变和剪裁区。
const HabitatArt = (() => {
  let serial = 0;
  function frame(defs, art) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150" width="200" height="150" aria-hidden="true" focusable="false" stroke-linejoin="round" stroke-linecap="round">
      <defs>
        <linearGradient id="XXalloy">
          <stop stop-color="#627986"/><stop offset=".09" stop-color="#b7c1be"/>
          <stop offset=".24" stop-color="#fff8e1"/><stop offset=".49" stop-color="#e8dbc3"/>
          <stop offset=".76" stop-color="#a8957e"/><stop offset=".92" stop-color="#645e59"/><stop offset="1" stop-color="#bbc1b2"/>
        </linearGradient>
        <linearGradient id="XXrim" x2="0" y2="1">
          <stop stop-color="#fff8e3"/><stop offset=".29" stop-color="#d5d3c5"/>
          <stop offset=".68" stop-color="#a59784"/><stop offset="1" stop-color="#6d665f"/>
        </linearGradient>
        <linearGradient id="XXiron">
          <stop stop-color="#243c49"/><stop offset=".22" stop-color="#6c858b"/>
          <stop offset=".35" stop-color="#d2d8cc"/><stop offset=".52" stop-color="#789096"/>
          <stop offset=".83" stop-color="#293942"/><stop offset="1" stop-color="#61727a"/>
        </linearGradient>
        <linearGradient id="XXamber" x2="0" y2="1">
          <stop stop-color="#ffd093"/><stop offset=".24" stop-color="#fba54b"/>
          <stop offset=".72" stop-color="#dd631c"/><stop offset="1" stop-color="#84371d"/>
        </linearGradient>
        <linearGradient id="XXleaf" x2=".35" y2="1">
          <stop stop-color="#e0f679"/><stop offset=".38" stop-color="#86cc49"/><stop offset="1" stop-color="#1e794d"/>
        </linearGradient>
        <radialGradient id="XXshadow"><stop stop-color="#06141e" stop-opacity=".85"/><stop offset="1" stop-color="#081621" stop-opacity="0"/></radialGradient>
        ${defs}
      </defs>
      ${art}
    </svg>`.replaceAll("XX","duoHab"+(++serial)+"_");
  }

  function bolts(points) {
    return points.map(([x,y])=>`<g transform="translate(${x} ${y})">
      <circle r="1.55" cy=".3" fill="#ede6cb"/><circle r="1.35" fill="#394853"/>
      <path d="m-.6.4 1.2-.8" stroke="#c3c8b9" stroke-width=".7"/>
    </g>`).join("");
  }
  function sprout(x,y,scale,flip) {
    return `<g transform="translate(${x} ${y}) scale(${flip?-scale:scale} ${scale})">
      <ellipse rx="13" ry="2.8" fill="#271913" opacity=".56"/>
      <path d="M0 0Q-3-14 1-29M-1-9Q-6-15-15-16M0-18L12-27" fill="none" stroke="#9dd063" stroke-width="2.7"/>
      <path fill="url(#XXleaf)" stroke="#265337" stroke-width=".7" d="M0-25Q-15-23-17-42Q1-40 0-25ZM1-19Q1-35 23-34Q16-18 1-19ZM-2-9Q-18-6-24-23Q-5-24-2-9ZM1-6Q2-21 20-18Q15-5 1-6Z"/>
      <path d="M-13-37Q-5-32-1-26M1-19Q8-28 18-31M-3-10Q-8-16-19-20M2-7L15-15" fill="none" stroke="#d7ed8a" stroke-width="1.1"/>
    </g>`;
  }

  function shield(active=false) {
    const arc="M28 96C28 52 60 20 100 20S172 52 172 96";
    const glass=arc+"C146 113 54 113 28 96Z";
    const light=active?"#85ffff":"#e9a459";
    const defs=`
      <radialGradient id="XXglass" cx=".47" cy=".75" r=".78">
        <stop stop-color="#8ffaf2" stop-opacity=".01"/>
        <stop offset=".57" stop-color="#42ceea" stop-opacity="${active?.14:.055}"/>
        <stop offset=".92" stop-color="#78efff" stop-opacity="${active?.46:.16}"/>
        <stop offset="1" stop-color="#dcffff" stop-opacity=".4"/>
      </radialGradient>
      <linearGradient id="XXdust" x2="1" y2="-.3">
        <stop stop-color="#a7471d" stop-opacity="0"/><stop offset=".35" stop-color="#f09042" stop-opacity=".87"/>
        <stop offset=".79" stop-color="#e76f2e" stop-opacity=".6"/><stop offset="1" stop-color="#ffcb84" stop-opacity="0"/>
      </linearGradient>
      <linearGradient id="XXearth" x2=".2" y2="1">
        <stop stop-color="#613522"/><stop offset=".56" stop-color="#aa6336"/><stop offset="1" stop-color="#4e301f"/>
      </linearGradient>
      <clipPath id="XXdome"><path d="${glass}"/></clipPath>
      <pattern id="XXmesh" width="28" height="16.16" patternUnits="userSpaceOnUse">
        <path d="M0 8.08 4.67 0H14L18.67 8.08 14 16.16H4.67ZM18.67 8.08H28" fill="none" stroke="#94fbff" stroke-width=".85"/>
      </pattern>
      <style>
        @media (prefers-reduced-motion:no-preference) {
          @keyframes XXpulse {to {stroke-dashoffset:-108}}
          .XXpulse {animation:XXpulse 3.8s linear infinite}
        }
      </style>`;
    return frame(defs,`
      <ellipse cx="100" cy="134" rx="97" ry="15" fill="url(#XXshadow)"/>
      <!-- 上风侧的橘色沙流在穹顶外缘分开 -->
      <g fill="none" stroke="url(#XXdust)">
        <path d="M2 77Q20 74 31 57C50 30 54 27 88 14S154 9 189 19" stroke-width="7" opacity=".42"/>
        <path d="M2 61C31 59 46 23 82 19M9 85Q29 70 35 58M76 15Q131-2 181 22" stroke-width="2.1"/>
        <path d="M4 69Q25 64 41 43T99 13M127 21Q153 19 194 42M169 59Q185 55 198 63" stroke-width="1.3"/>
      </g>
      <path d="M13 53l10-4M25 48l4-2M39 30l5-4M56 21l4-2M142 13l7 2M170 22l7 2M183 47l6 1M10 90l5-3" fill="none" stroke="#ffb062" stroke-width="1.4"/>
      <path fill="#dc7335" d="M5 79l8-5 2 2-5 5ZM23 36l4-3 3 2-4 3ZM51 15l7-2-2 4h-6ZM153 24l5 1-1 3-5-2ZM177 36l4 1-2 3-4-1Z"/>
      <!-- 四脚铝制种植台、密封沿与下部散热器 -->
      <path fill="#192b35" stroke="#081a23" stroke-width="1.8" d="M25 117H175L166 133H34Z"/>
      <path fill="url(#XXiron)" stroke="#0d242e" stroke-width="1.4" d="M32 123H57L53 136H31ZM143 123H168L169 136H147Z"/>
      <path d="M31 133h23m93 0h22" stroke="#63757a" stroke-width="2"/>
      <path d="M18 106 31 84 41 80H159L169 84 182 106V120L170 130H30L18 120Z" fill="url(#XXrim)" stroke="#152631" stroke-width="2"/>
      <path d="M19 108 34 116H166L181 108V119L169 128H31L19 119Z" fill="url(#XXalloy)"/>
      <path d="M20 117 33 123H167L180 117V121L169 128H31L20 121Z" fill="url(#XXamber)"/>
      <path d="M18 106 32 84 42 80H158L168 84 182 106 169 115H31Z" fill="#d6d1bd" stroke="#fceaca" stroke-width="1.4"/>
      <path d="M31 101 42 85H158L169 101 157 109H43Z" fill="url(#XXearth)" stroke="#4f443a" stroke-width="4"/>
      <path d="M34 102 44 87H156L166 102M39 106H161" fill="none" stroke="#c2834c" stroke-width="1.2"/>
      <path d="M47 93l3 1M54 89l5 1M75 103l5-1M119 91l4 1M146 101h6M92 104h3" stroke="#e69a52" stroke-width="1.4"/>
      <path d="M44 116 49 128H151L156 116Z" fill="#31434b" stroke="#152631"/>
      <rect x="76" y="117.5" width="48" height="8.5" rx="3" fill="#0f242d" stroke="#7f928a"/>
      <rect x="80" y="120" width="40" height="3" rx="1.5" fill="${light}"/>
      <path d="M55 119l2 5m4-5 2 5m4-5 2 5m62 0 2-5m4 5 2-5m4 5 2-5" stroke="#151f27" stroke-width="3"/>
      ${bolts([[36,119],[164,119],[42,111],[158,111]])}
      <!-- 田垄 -->
      ${sprout(65,97,.86,true)}${sprout(135,97,.82,false)}${sprout(100,101,1.26,false)}
      <path d="${glass}" fill="url(#XXglass)" stroke="${active?"#73fdff":"#a7cbcc"}" stroke-width="${active?2:1.15}" opacity="${active?1:.74}"/>
      <g clip-path="url(#XXdome)">
        <path d="M39 78Q55 36 84 26Q59 40 52 66Z M56 64Q61 45 79 35Q65 46 61 60Z" fill="#edffff" opacity=".47"/>
        <path d="M45 97Q58 32 100 20Q145 38 155 99M36 60Q100 83 164 60M74 25Q100 37 126 25" fill="none" stroke="#cdf8fe" stroke-width=".9" opacity=".23"/>
        ${active?`<path d="M14 7H186V110H14Z" fill="url(#XXmesh)" opacity=".25"/>`:""}
      </g>
      ${active?`
        <path d="${arc}" fill="none" stroke="#13dffa" stroke-width="10" opacity=".15"/>
        <path d="${arc}" fill="none" stroke="#1ee6ff" stroke-width="5" opacity=".36"/>
        <path class="XXpulse" d="${arc}" fill="none" stroke="#edffff" stroke-width="2.8" stroke-dasharray="23 9 3 73"/>
        <path d="M24 81 35 64 32 64 46 46 42 47 55 32M125 23 142 34 139 34 158 48 154 48 171 73" stroke="#c4ffff" stroke-width="1.6" fill="none"/>
        <path d="m41 40 4 7 7 2-7 2-3 8-2-8-8-2 7-2Z" fill="#fffce0"/>
        <path d="M27 96Q101 120 173 96" stroke="#7effff" stroke-width="1.2" fill="none"/>
      `:""}
      ${[0,1].map(i=>`<g transform="${i?"translate(200 0) scale(-1 1)":"translate(0 0)"}">
        <path d="M16 104 19 89 26 84H34L39 93 35 106 31 111H21Z" fill="url(#XXalloy)" stroke="#273c45" stroke-width="1.4"/>
        <path d="M20 91 25 83H34L38 90 34 94H22Z" fill="url(#XXamber)" stroke="#864b2a"/>
        <path d="M23 95H34L32 105H22Z" fill="#344650"/>
        <path d="M27 97v5" stroke="${light}" stroke-width="3.2"/>
        <path d="M25 84h8" stroke="#ffdfa5" stroke-width="1.5"/>
      </g>`).join("")}
    `);
  }

  function tank(active=false) {
    const defs=`
      <linearGradient id="XXfluid" x2=".17" y2="1">
        <stop stop-color="${active?"#acf993":"#b6c984"}"/>
        <stop offset=".16" stop-color="${active?"#69ce70":"#849e60"}"/>
        <stop offset=".53" stop-color="${active?"#328859":"#516c4d"}"/>
        <stop offset="1" stop-color="#173832"/>
      </linearGradient>
      <linearGradient id="XXwindow">
        <stop stop-color="#0c262b" stop-opacity=".58"/><stop offset=".15" stop-color="#ecffff" stop-opacity=".34"/>
        <stop offset=".31" stop-color="#ecffff" stop-opacity="0"/><stop offset=".75" stop-color="#ecffff" stop-opacity="0"/>
        <stop offset=".94" stop-color="#163238" stop-opacity=".5"/><stop offset="1" stop-color="#a2eeff" stop-opacity=".34"/>
      </linearGradient>
      <clipPath id="XXport"><rect x="71" y="55" width="57" height="59" rx="11"/></clipPath>
      <style>
        @media (prefers-reduced-motion:no-preference) {
          @keyframes XXrise {0%{transform:translateY(11px);opacity:0}20%,72%{opacity:.92}100%{transform:translateY(-17px);opacity:0}}
          .XXrise {animation:XXrise 3.3s ease-in infinite}
        }
      </style>`;
    return frame(defs,`
      <ellipse cx="101" cy="137" rx="80" ry="11" fill="url(#XXshadow)"/>
      <path d="M58 121H141L134 137H64Z" fill="#212f38" stroke="#142630" stroke-width="2"/>
      <rect x="56" y="124" width="23" height="15" rx="3" fill="url(#XXiron)"/>
      <rect x="121" y="124" width="23" height="15" rx="3" fill="url(#XXiron)"/>
      <path d="M55 138H80M120 138H145" stroke="#192730" stroke-width="3"/>
      <!-- 排气回路和铜管 -->
      <path d="M133 44H155Q168 44 168 57V94Q168 105 154 105H137" stroke="#132731" stroke-width="15" fill="none"/>
      <path d="M133 44H155Q168 44 168 57V94Q168 105 154 105H137" stroke="url(#XXamber)" stroke-width="11" fill="none"/>
      <path d="M133 41H155Q165 41 165 56V94Q165 102 155 102H137" stroke="#ffcc84" stroke-width="2.4" fill="none"/>
      <rect x="159.5" y="58" width="17" height="33" rx="4" fill="url(#XXiron)" stroke="#263841" stroke-width="1.4"/>
      <path d="M161 62h14m-14 5h14m-14 5h14m-14 5h14m-14 5h14m-14 5h14" stroke="#24343b" stroke-width="1.7"/>
      <path d="M55 72H39Q29 72 29 82V105Q29 116 41 116H62" stroke="#112a35" stroke-width="12" fill="none"/>
      <path d="M55 72H39Q29 72 29 82V105Q29 116 41 116H62" stroke="#8c9b9e" stroke-width="8" fill="none"/>
      <path d="M56 70H39Q27 70 27 83V105Q27 114 41 114H62" stroke="#f4ebd6" stroke-width="1.8" fill="none"/>
      <rect x="22" y="86" width="14" height="12" rx="2" fill="url(#XXamber)" stroke="#664020"/>
      <!-- 罐盖、颈部与右侧手轮 -->
      <path d="M71 30V22Q71 17 78 17H113Q119 17 119 25V30" fill="url(#XXiron)" stroke="#142f3b" stroke-width="2"/>
      <path d="M85 21H108" stroke="#f9e6c3" stroke-width="2"/>
      <rect x="127" y="23" width="10" height="15" fill="url(#XXiron)" stroke="#1d3641"/>
      <g transform="translate(132 21) scale(1 .56)" fill="none">
        <ellipse rx="17" ry="14" stroke="#662c1c" stroke-width="7"/>
        <path d="M-15 0H15M0-12V12" stroke="#e66928" stroke-width="5"/>
        <ellipse rx="17" ry="14" stroke="#ee7330" stroke-width="4.5"/>
        <path d="M-17-1A17 14 0 0 1 17-1" stroke="#ffd296" stroke-width="2.5"/>
        <circle r="4" fill="#d2d9c2" stroke="#5d5348" stroke-width="2"/>
      </g>
      <path d="M52 46C58 19 142 19 148 46V113Q148 133 100 133T52 113Z" fill="url(#XXalloy)" stroke="#122731" stroke-width="2"/>
      <path d="M56 40Q80 23 126 31" fill="none" stroke="#ffefca" stroke-width="2.4"/>
      <path d="M62 32V44H48V31" fill="url(#XXiron)" stroke="#142733" stroke-width="1.3"/>
      <!-- 压力表 -->
      <g transform="translate(55 24)">
        <circle r="17.7" fill="url(#XXrim)" stroke="#192f3b" stroke-width="1.8"/>
        <circle r="14.5" fill="#192c38"/>
        <circle r="12.2" fill="#fae8c1"/>
        <path d="M-9 2A9 9 0 0 1 5-7.5" stroke="#368d7e" stroke-width="2.5" fill="none"/>
        <path d="M6-6.7A9 9 0 0 1 9 1" stroke="#db562d" stroke-width="2.5" fill="none"/>
        <path d="M-7-1l-2.5-.5M-5-5l-2-2M0-7v-3M5-5l2-2" stroke="#172b33" stroke-width="1.1"/>
        <path d="M2 4L-1 0 0-10 1 0Z" transform="rotate(${active?27:-65})" fill="#ab351c"/>
        <circle r="2" fill="#253a43"/>
      </g>
      <!-- 两圈锁箍 -->
      <path d="M49 41Q100 34 151 41V49Q99 43 49 49ZM49 116Q100 123 151 116V125Q100 134 49 125Z" fill="url(#XXamber)" stroke="#67391e" stroke-width="1.2"/>
      <path d="M50 42Q99 35 150 42M51 118Q100 124 149 118" fill="none" stroke="#ffdb97" stroke-width="1.4"/>
      <path d="M51 52Q101 46 149 52M51 113Q101 120 149 113" fill="none" stroke="#352e2b" stroke-width="1.6"/>
      ${[56,143].map(x=>`<g transform="translate(${x} 0)">
        <rect x="-6" y="39" width="12" height="13" rx="2" fill="url(#XXiron)" stroke="#35474d"/>
        <rect x="-6" y="114" width="12" height="13" rx="2" fill="url(#XXiron)" stroke="#35474d"/>
        <path d="M-4 62h8m-8 5h8m-8 5h8m-8 5h8" stroke="#35474d" stroke-width="2.3"/>
        ${bolts([[0,45],[0,121]])}
      </g>`).join("")}
      <rect x="137" y="82" width="11" height="26" rx="3" fill="#22383e" stroke="#c3baa4"/>
      <path d="M142.5 103V88" stroke="${active?"#79f9dd":"#a58b62"}" stroke-width="4"/>
      <path d="M139 92h7m-7 6h7" stroke="#22383e" stroke-width="1.2"/>
      <rect x="63" y="48" width="73" height="72" rx="16" fill="url(#XXrim)" stroke="#2a3b43" stroke-width="1.3"/>
      <rect x="68" y="52" width="63" height="65" rx="13" fill="#0c242d" stroke="#61777a" stroke-width="1.4"/>
      <!-- 透明观察窗内的混合液、植物残片和气泡 -->
      <g clip-path="url(#XXport)">
        <rect x="71" y="55" width="57" height="59" fill="#255055"/>
        <path d="M70 69Q82 63 100 69T129 68V115H70Z" fill="url(#XXfluid)"/>
        <path d="M70 69Q82 63 100 69T129 68" fill="none" stroke="#d7f2a6" stroke-width="1.6"/>
        <path d="M66 106L73 98 82 102 91 96 100 102 112 97 122 101 131 97V117H66Z" fill="#533a27"/>
        <path d="M70 106H76L85 109 92 102 99 106 108 103 119 107 130 101V116H70Z" fill="#342b24"/>
        <path d="M81 103l4 1m6-5 6 3m7 7 5-2m8-6 5 3" stroke="#bd8650" stroke-width="1.6"/>
        <path d="M97 94Q93 78 115 73Q117 94 97 94ZM95 93Q80 94 80 79Q94 78 95 93Z" fill="url(#XXleaf)" stroke="#27523b"/>
        <path d="M92 100Q103 85 111 79M95 95 84 83M103 86v-4M101 89l6-1" fill="none" stroke="#e1f8a5" stroke-width="1.3"/>
        ${[[81,76,2],[85,63,2.8],[101,74,1.5],[118,91,2.4],[113,63,1.6],[121,80,1.4],[89,96,1.3]].map(([x,y,r],i)=>`
          <g transform="translate(${x} ${y})"><g ${active?`class="XXrise" style="animation-delay:-${i*.49}s"`:""}>
            <circle r="${r}" fill="#dcf9df" fill-opacity=".23" stroke="#e6f6d8" stroke-width=".75"/>
            <circle r=".62" cx="-.5" cy="-.7" fill="#fffde0"/>
          </g></g>`).join("")}
        <rect x="71" y="55" width="57" height="59" fill="url(#XXwindow)"/>
        <path d="M76 87V65Q76 59 84 59H92" fill="none" stroke="#f7fff5" stroke-opacity=".64" stroke-width="2.3"/>
        <path d="M122 63v7m0 7v4" stroke="#cbf1eb" stroke-opacity=".65" stroke-width="1.3"/>
      </g>
      ${bolts([[70,55],[129,55],[70,113],[129,113]])}
      <rect x="81" y="121" width="37" height="10" rx="3" fill="#344b51" stroke="#121f2b" stroke-width="1.4"/>
      <path d="M87 126h25" stroke="${active?"#95ffcd":"#e5a456"}" stroke-width="3.4"/>
    `);
  }
  return {shield,tank};
})();
