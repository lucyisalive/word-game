"use strict";
// 多多鸟的图形和动画只依赖传入的表情与动作，同页的缩略图、互动图各用自己的资源名。
const DodoArt=(()=>{
  let serial=0;
  function svg(mood="happy",action="idle"){
    const id="duoBird"+(++serial);
    const hug=action==="hug",kiss=action==="kiss",feed=action==="feed",clean=action==="clean",peck=action==="peck";
    const snuggle=hug||kiss,delighted=snuggle||clean;
    const grumpy=!delighted && !feed && (mood==="grumpy" || peck);
    const lonely=!delighted && !feed && !peck && mood==="lonely";
    const hungry=!delighted && !feed && !peck && mood==="hungry";
    const color=name=>"url(#"+id+name+")";
    function gradient(name,stops,radial=""){
      const tag=radial?"radialGradient":"linearGradient";
      const attrs=radial?'cx="'+radial[0]+'" cy="'+radial[1]+'" r="'+radial[2]+'"':'x1=".3" y1="0" x2=".6" y2="1"';
      return '<'+tag+' id="'+id+name+'" '+attrs+'>'+stops.map((c,i)=>'<stop offset="'+i/(stops.length-1)+'" stop-color="#'+c+'"/>').join("")+'</'+tag+'>';
    }
    // 动画只命中这个实例。无动画时保留表情、爱心、食物及泡泡等动作反馈。
    const animations=[];
    function motion(part,origin,frames,duration){
      const key=id+part;
      animations.push('#'+id+' .'+part+'{transform-box:view-box;transform-origin:'+origin+';animation:'+key+' '+duration+'}@keyframes '+key+'{'+frames+'}');
    }
    motion("breath","208px 295px","50%{transform:scale(1.007,1.017)}",grumpy?"1.8s ease-in-out infinite":"3.6s ease-in-out infinite");
    motion("curl","318px 205px","0%,66%,87%,100%{transform:rotate(0)}73%{transform:rotate(6deg)}80%{transform:rotate(-4deg)}","5.2s ease-in-out infinite");
    if(!delighted)motion("blink","174px 104px","0%,65%,70%,100%{transform:scaleY(1)}67.5%{transform:scaleY(.06)}","4.45s linear infinite");
    if(snuggle){
      motion("head","180px 165px",kiss?"35%,53%{transform:translate(-11px,-3px) rotate(8deg)}":"38%,66%{transform:translate(6px,5px) rotate(-9deg)}","1s ease-in-out");
      motion("wing","247px 200px","30%,64%{transform:translate(-6px,2px) rotate(43deg)}","1.08s ease-in-out");
      motion("near","164px 204px","30%,64%{transform:translate(8px,1px) rotate(-34deg)}","1.08s ease-in-out");
    }
    if(clean){
      motion("torso","210px 287px","20%,60%{transform:rotate(4deg)}40%,80%{transform:rotate(-4deg)}",".86s ease-in-out");
      motion("tuft","173px 50px","25%,68%{transform:rotate(-10deg)}45%,82%{transform:rotate(12deg)}",".92s ease-in-out");
    }
    if(feed||peck){
      motion("head","178px 162px",feed?
        "12%{transform:translate(2px,-3px) rotate(4deg)}35%,40%{transform:translate(-15px,35px) rotate(-42deg)}65%{transform:translate(1px,-4px) rotate(8deg)}":
        "13%{transform:rotate(6deg)}30%,38%{transform:translate(-10px,9px) rotate(-24deg)}62%{transform:rotate(5deg)}",
        feed?"1.08s cubic-bezier(.44,0,.36,1)":".72s ease-in-out");
      motion("jaw","134px 140px","14%,60%,80%{transform:rotate(-9deg)}34%,70%{transform:rotate(0)}","1s ease-in-out");
      motion("wing","253px 208px","35%{transform:rotate(-13deg)}",".92s ease-in-out");
      if(feed)motion("snack","86px 307px","0%,35%{transform:scale(1);opacity:1}44%,100%{transform:scale(.12);opacity:0}","1.08s ease-out both");
    }
    function particle(type,x,y,s,dx,dy,delay){
      const name="glint"+animations.length;
      motion(name,x+"px "+y+"px","0%{transform:translate(0,10px) scale(.08);opacity:0}25%{transform:scale(1.12);opacity:1}62%{opacity:1}100%{transform:translate("+dx+"px,"+dy+"px) scale(.7);opacity:0}",".79s ease-out "+delay+"s both");
      const shape=type==="heart"?
        `<path fill="${color("love")}" stroke="#ffbd95" stroke-width="1.4" d="M0 14C-5 10-16 3-16-5C-16-14-5-16 0-9C5-16 16-14 16-5C16 3 5 10 0 14Z"/><path d="M-12-5Q-11-10-7-10" stroke="#fff6d7" stroke-width="3"/>`:
        type==="bubble"?
        '<circle r="13" fill="#64ddf3" fill-opacity=".18" stroke="#8ceef7" stroke-width="1.6"/><path d="M-9-3Q-8-9-2-9M8 6l-3 2" stroke="#f2ffff" stroke-width="2.9"/>':
        '<path d="M0-17Q2-2 13 0Q2 2 0 17Q-2 2-13 0Q-2-2 0-17Z" fill="#fff6b4"/>';
      return `<g class="${name}"><g transform="translate(${x} ${y}) scale(${s})">${shape}</g></g>`;
    }
    const effects=snuggle?
      particle("heart",45,80,1,-13,-44,.21)+particle("heart",kiss?70:295,kiss?51:79,1.22,12,-39,.06)+particle("heart",kiss?20:332,kiss?108:107,.65,3,-32,.34):
      clean?
      particle("bubble",59,97,1.14,-13,-41,.09)+particle("bubble",267,52,.78,10,-31,.16)+particle("bubble",340,125,1.45,13,-34,.01)+
      particle("bubble",302,95,.6,8,-33,.31)+particle("star",77,60,.83,7,-27,.17)+particle("star",314,64,.9,5,-38,.28)+particle("star",67,244,.8,-15,-19,.34):
      peck?particle("star",47,267,1.07,-13,16,.17)+particle("star",22,251,.57,-7,-14,.26):
      feed?particle("star",27,287,.6,-12,-19,.41)+particle("star",64,311,.43,-9,-11,.44):"";
    const eye=delighted?
      '<path d="M151 110Q170 82 193 104" stroke="#182d42" stroke-width="8"/><path d="M154 116Q169 106 185 111" stroke="#ffefcf" stroke-width="3"/>':
      `<g class="blink">
        <ellipse cx="174" cy="105" rx="29" ry="31" fill="#2e4a61" opacity=".52"/>
        <ellipse cx="174" cy="103" rx="27.2" ry="29.7" fill="${color("white")}" stroke="#243d50" stroke-width="3"/>
        <g transform="translate(${grumpy?168:hungry?165:171} ${lonely?102:hungry?109:105}) scale(${hungry?0.79:lonely?1.1:1})">
          <ellipse rx="21.2" ry="24.3" fill="${color("iris")}" stroke="#172536" stroke-width="2.5"/>
          <path d="M-15 11Q-1 29 15 11Q-2 22-15 11Z" fill="#ffce78"/>
          <ellipse cy="-3" rx="15.8" ry="${lonely?20:18.4}" fill="#0c1727"/>
          <circle cx="-7" cy="-11" r="7.2" fill="#fff"/>
          <circle cx="8" cy="6" r="3.35" fill="#fffbda"/>
        </g>
        ${grumpy?`<path d="M144 111Q164 102 202 81Q185 55 158 72Q144 81 144 111" fill="#75a2b5"/><path d="M140 109Q164 104 201 78" stroke="#203449" stroke-width="8.5"/>`:""}
        ${lonely?'<path d="M151 117Q173 126 197 118Q184 140 162 128Z" fill="#76dce8" opacity=".86"/><path d="M158 121Q169 125 178 124" stroke="#efffff" stroke-width="3"/>':""}
      </g>`;
    const brow=grumpy?"":
      `<path d="${lonely?"M148 61Q158 74 181 67":hungry?"M145 72Q154 56 175 61":"M153 67Q167 55 184 64"}" stroke="#284256" stroke-width="6.3"/>`;
    const lower=hungry?"-14":delighted?"-7":grumpy?"1":"-3";
    return `<svg xmlns="http://www.w3.org/2000/svg" id="${id}" viewBox="0 0 400 350" width="100%" height="100%" preserveAspectRatio="xMidYMid meet" focusable="false" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
      <style>@media (prefers-reduced-motion:no-preference){${animations.join("")}}</style>
      <defs>
        ${gradient("body",["d3edf0","8db6c3","597f99","385674","243c57"],[.35,.15,.93])}
        ${gradient("head",["d5f0ed","92bbc7","6695ae","49678b"],[.29,.14,.94])}
        ${gradient("belly",["fffdf0","fff2ce","f5ce96","c48164"],[.31,.24,.8])}
        ${gradient("wing",["bbe1e2","7cacc0","477395","2f4b70"],[.3,.08,.95])}
        ${gradient("cream",["ffffec","ffedc0","ebb988","ac7061"])}
        ${gradient("white",["ffffff","fffef2","ead6b9"],[.35,.29,.73])}
        ${gradient("face",["fff8db","f7e0b7","e5ac81"],[.36,.34,.76])}
        ${gradient("iris",["193044","392c38","ac6338","ffc258"])}
        ${gradient("beak",["ffef9b","ffbf45","f38525","b54829"],[.35,.14,.87])}
        ${gradient("bill",["ffdf77","ff9735","d84e27"])}
        ${gradient("tip",["537087","273d59","101f34"])}
        ${gradient("feet",["c95a2f","f7842e","ffbf42","e66420"])}
        ${gradient("shine",["fff9dd","f0ab64","a25c44"])}
        ${gradient("ring",["90cdd0","48717d","162b3b","344c62"])}
        ${gradient("lamp",["f2ffff","56f8e3","0ca0af"],[.29,.21,.81])}
        ${snuggle?gradient("love",["ffad92","ff5b6e","c8205a"]):""}
      </defs>
      <ellipse cx="200" cy="320" rx="119" ry="14" fill="#081521" opacity=".45"/>
      <ellipse cx="185" cy="320" rx="96" ry="8" fill="#081521" opacity=".63"/>
      <!-- 两脚分开落地，后脚略暗。 -->
      <g stroke="#64362c" stroke-width="4">
        <path d="M126 265Q150 258 163 275L156 304Q180 310 173 319Q167 323 144 318Q132 327 112 323Q105 321 109 315Q84 322 85 313Q87 304 124 302Z" fill="${color("feet")}"/>
        <path d="M126 265Q150 258 163 275L156 304Q180 310 173 319Q167 323 144 318Q132 327 112 323Q105 321 109 315Q84 322 85 313Q87 304 124 302Z" fill="#84283f" opacity=".21" stroke="none"/>
        <path d="M223 274Q240 268 261 270L252 306Q281 312 273 322Q268 328 244 321Q231 336 206 329Q198 326 204 320Q176 326 177 316Q179 306 218 305Z" fill="${color("feet")}"/>
        <path d="M204 320Q212 314 224 314M244 321L241 315M109 315Q117 309 125 309" stroke="#b8572a" stroke-width="3"/>
        <path d="M187 313L212 310M212 323L230 319M253 312L265 316M96 309L110 307" stroke="#ffe899" stroke-width="4"/>
      </g>
      <g class="torso"><g class="breath">
        <!-- 奶油色的短卷尾。 -->
        <g class="curl">
          <path d="M305 221C321 195 299 171 327 147C341 135 358 141 357 152C339 142 329 171 345 169C357 168 360 143 380 157C385 161 385 166 385 170C368 162 371 181 361 187Q375 182 380 190Q363 219 305 221Z" fill="${color("cream")}" stroke="#654039" stroke-width="4"/>
          <path d="M326 174C323 157 335 144 346 146M344 178Q352 178 363 165" stroke="#fffced" stroke-width="5"/>
          <path d="M334 184Q339 202 360 189Q349 207 335 205" fill="#b8755b" opacity=".62"/>
        </g>
        <g class="near">
          <path d="M139 168Q92 154 69 215Q65 229 77 227Q75 246 91 243Q99 260 121 233L157 198Z" fill="${color("wing")}" stroke="#26394f" stroke-width="4"/>
        </g>
        <path d="M117 144C155 122 209 117 251 130C298 144 315 167 332 193L340 185Q344 205 336 219C339 238 326 264 302 280L306 284Q288 293 267 292C225 311 159 306 126 290C96 274 76 241 84 207Q91 171 117 144Z" fill="${color("body")}" stroke="#21344c" stroke-width="4.6"/>
        <path d="M236 129Q293 132 332 195L339 188Q344 202 336 216Q329 180 283 160Q257 149 234 151Z" fill="#eeccac" opacity=".6"/>
        <path d="M96 185Q123 155 177 182Q209 199 238 243Q260 277 293 281C245 305 174 313 126 288Q72 253 89 201Z" fill="${color("belly")}"/>
        <path d="M94 202Q76 254 136 291Q107 263 110 235Q98 228 103 204Z" fill="#fff9de" opacity=".63"/>
        <path d="M142 231q6 10 15 0M182 238q7 10 16-1M157 253q6 9 13 0M206 264q7 8 14-2" stroke="#dca876" stroke-width="3.4" opacity=".68"/>
        <path d="M105 182Q127 225 213 209L248 189L228 156Z" fill="#8a4536" opacity=".22"/>
        <!-- 小翅膀由肩部向下卷，三片圆头飞羽。 -->
        <g class="wing">
          <path d="M227 199Q200 227 232 260Q259 289 295 275L280 263Q309 268 311 250Q323 241 300 213Z" fill="#243854" opacity=".46"/>
          <path d="M218 204C228 174 275 175 299 211Q327 246 301 242Q305 267 277 259Q275 280 245 257Q211 235 218 204Z" fill="${color("wing")}" stroke="#293f5b" stroke-width="4"/>
          <path d="M222 204Q237 175 270 191Q244 187 228 220Q221 217 222 204Z" fill="#c7e6e1"/>
          <path d="M238 209Q241 224 255 218Q263 231 276 222Q286 232 293 220" stroke="#345979" stroke-width="3" opacity=".8"/>
          <path d="M238 205Q242 218 255 214Q265 225 276 218Q285 225 291 217" stroke="#afd0d7" stroke-width="3.5"/>
          <path d="M277 259Q261 253 253 241M301 242Q291 242 280 235" stroke="#2a4562" stroke-width="3.2"/>
        </g>
        <!-- 沿胸廓弯曲的气密颈环和一枚小型发光扣。 -->
        <path d="M103 147Q154 169 239 138L254 156Q225 209 134 198Q111 195 99 172Z" fill="${color("ring")}" stroke="#172f42" stroke-width="4"/>
        <path d="M104 169Q133 213 225 176" stroke="#9cd8de" stroke-width="5.7" opacity=".75"/>
        <path d="M107 174Q140 204 212 182" stroke="#6affec" stroke-width="3.7"/>
        <path d="M208 173L218 187L232 178L221 163Z" fill="${color("shine")}" stroke="#294052" stroke-width="3.3"/>
        <path d="M120 178L148 178L154 184L155 200L149 208L126 208L118 202L115 186Z" fill="${color("shine")}" stroke="#633e36" stroke-width="3.4"/>
        <circle cx="135" cy="193" r="12" fill="#1e3647" stroke="#ffe0a0" stroke-width="2"/>
        <circle cx="135" cy="193" r="7" fill="${color("lamp")}"/>
        <path d="M123 198L147 187" stroke="#ddffff" stroke-width="2.3"/>
        <g class="head"><g transform="rotate(${lonely?-7:hungry?4:grumpy?-3:0} 178 160)">
          <path d="M101 149Q82 113 101 75Q121 31 176 32C222 31 257 63 256 111L268 101Q269 125 251 141L261 140Q254 157 232 161Q209 179 164 178Q124 175 101 149Z" fill="${color("head")}" stroke="#23364f" stroke-width="4.5"/>
          <path d="M233 64Q256 88 254 117L266 108Q262 132 242 142Q254 108 233 64Z" fill="#f5c799" opacity=".78"/>
          <g class="tuft">
            <path d="M135 46C128 31 135 15 157 12Q151 25 158 30Q173 7 201 16Q188 19 182 32C198 23 212 31 217 42Q198 40 190 48" fill="${color("head")}" stroke="#263b53" stroke-width="4"/>
            <path d="M137 47C133 29 145 20 151 19Q144 35 157 40Q168 19 190 18Q177 27 178 38Q194 29 206 37Q189 40 179 54Z" fill="#d9f2e7"/>
          </g>
          <path d="M99 101Q107 65 140 52" stroke="#e2f8e5" stroke-width="6" opacity=".87"/>
          <path d="M116 134Q116 99 137 82C161 53 206 67 215 104Q218 120 242 122Q233 136 221 136L232 140C210 166 147 186 116 150Z" fill="${color("face")}"/>
          <path d="M206 148Q182 163 149 158Q141 157 127 149Q156 184 206 148Z" fill="#fff0c5"/>
          <ellipse cx="207" cy="135" rx="17" ry="8" fill="${delighted?"#fa8773":"#ef8669"}" opacity="${delighted?0.88:0.59}"/>
          <path d="M199 136l3-5M207 137l3-5M215 137l2-4" stroke="#fff1ba" stroke-width="2.8"/>
          ${eye}${brow}
          ${lonely?'<path d="M194 125Q180 141 186 147Q191 153 198 147Q203 141 194 125Z" fill="#65dff5" stroke="#328ba6" stroke-width="2"/><ellipse cx="191" cy="141" rx="2.6" ry="4" fill="white"/>':""}
          ${grumpy?'<path d="M220 77q6 2 7 8m3-12q-2 7 4 8m-12 6q6-2 6 5m6-6l6-1" stroke="#ffad72" stroke-width="4"/>':""}
          <!-- 渡渡鸟的大喙，先绘下颌和舌，再叠上拱起的喙鞘与深色钩尖。 -->
          <g class="jaw"><g transform="rotate(${lower} 134 140)">
            <path d="M47 143Q97 143 141 132Q136 163 87 169L51 168Z" fill="#5a2734" stroke="#4d3031" stroke-width="4"/>
            <path d="M63 157Q83 140 110 156L77 165Z" fill="#ff8380"/>
            <path d="M51 151C88 163 118 153 139 138Q121 177 57 174Z" fill="${color("bill")}" stroke="#69362d" stroke-width="3.6"/>
          </g></g>
          <path d="M106 92C122 91 133 115 144 133C128 150 97 154 72 151C56 149 54 171 41 192C26 185 13 162 20 139C25 116 44 105 70 106Q91 108 106 92Z" fill="${color("beak")}" stroke="#64342c" stroke-width="4.5"/>
          <path d="M21 143Q24 121 42 114C54 109 69 123 73 151Q60 150 41 192Q14 172 21 143Z" fill="${color("tip")}" stroke="#243042" stroke-width="3.3"/>
          <path d="M24 157Q21 127 44 119Q56 118 61 131C47 123 26 145 24 157Z" fill="#9fbfc5"/>
          <path d="M61 111Q81 107 99 102Q76 121 62 117Z" fill="#fff3b5"/>
          <path d="M99 98Q124 115 123 142L144 133Q121 80 99 98Z" fill="#f69539"/>
          <path d="M70 143Q103 148 133 133" stroke="#e06b24" stroke-width="3.6"/>
          <path d="M88 118Q104 104 110 117Q109 125 99 126Q89 127 88 118Z" fill="#ffe295"/>
          <path d="M88 118Q102 105 109 117Q103 125 88 120Z" fill="#66342a"/>
          <path d="M140 132Q145 131 149 137" stroke="#593029" stroke-width="3.7"/>
        </g></g>
      </g></g>
      ${feed?`<g class="snack" fill="${color("beak")}" stroke="#9e5428" stroke-width="2.3">
        <ellipse cx="69" cy="312" rx="8" ry="5" transform="rotate(-20 69 312)"/><ellipse cx="85" cy="304" rx="6" ry="10" transform="rotate(28 85 304)"/>
        <path d="M80 312Q82 307 85 302" stroke="#fff5bc" stroke-width="2.6"/></g>`:""}
      ${effects}
    </svg>`;
  }
  return {svg};
})();
