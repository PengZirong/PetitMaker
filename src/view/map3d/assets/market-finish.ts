// Only flower displays, the two awnings and the glazed planter compile this variant.
// Position is in catalogue cells. Derivatives keep piping and plank
// joints from turning into flickering lines in oblique, distant views.
export const marketFinish = /* glsl */ `
  vec3 shop = vLocalPart;
  bool wax = false;
  float aaShop = clamp(length(fwidth(shop)),.002,.105);
  float lot = floor(3.*vPatina);
  if (uFinish >= 16.) {
    bool petal = uFinish == 16. ?
      (shop.y>.965 || (shop.y>.46 && shop.y<.71)) && (c.r>.55 || c.b>.52) :
      shop.y>.405 && (c.r>.365 || c.b>.41) && (c.b>.12 || c.g>.32);
    if (petal) {
      // Preserve pale edges and the contrast against each flower heart.
      float petalLight = max(c.r,max(c.b,c.g));
      vec3 pigment = lot < .5 ? vec3(1.,.352,.284) : lot < 1.5 ?
        vec3(.66,.316,.89) : vec3(.98,.804,.307);
      diffuseColor.rgb = mix(c, pigment*petalLight,.64);
      grain = .024*detail.g;
    } else grain = .14*detail.r;
  } else if (uFinish == 14.) {
    grain = detail.r*.19;
    if (shop.y > 1.66 && c.g > c.r) {
      // Green/ivory food stripes and the two-tone bazaar fabric share
      // the mill dye, leaving the brass piping and frame uncoloured.
      bool teal = c.b > c.r;
      vec3 dye = lot < .5 ? c : lot < 1.5 ?
        (teal ? vec3(.18,.40,.76) : vec3(.79,.22,.115)) :
        (teal ? vec3(.52,.235,.50) : vec3(.048,.48,.35));
      diffuseColor.rgb = mix(c,dye,.86);
      if (teal && c.g > .49) diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.95,.84,.62),.52);
      grain = detail.g*.055;
    }
    if (shop.y > 1.66) {
      float crease = abs(fract(shop.x*(c.b>c.r ? 4. : 3.82)+(c.b>c.r ? .5 : 0.))-.5);
      float stitch = smoothstep(.39-aaShop,.48,crease) * (1.-smoothstep(.03,.1,aaShop));
      diffuseColor.rgb *= 1.-.24*stitch;
      if (shop.z < -.44 && shop.y < 1.98) diffuseColor.rgb *= 1.-.33*smoothstep(1.83,1.99,shop.y);
    } else {
      // Contact at the fascia and in the tray, with warm bounced
      // light on the front of each parcel. Keep the wood matte.
      float shelf = smoothstep(.56,.74,shop.y)*(1.-smoothstep(.74,.79,shop.y));
      float under = smoothstep(-.38,.33,shop.z)*smoothstep(.81,.89,shop.y);
      diffuseColor.rgb *= 1.-.31*shelf-.26*under;
      if (shop.y>.835 && shop.y<1.46 && abs(shop.x)<.793) {
        // The ceramic neck and ear share one glaze. The horizontal
        // decoration runs only on the body, never across the aperture.
        bool ceramic = c.b>.4 && c.g>.33 && c.r<.07;
        bool fruit = c.b<.068 && max(c.r,c.g)>.42 && shop.x<.30 && shop.y>.895;
        if (ceramic) {
          glaze = true;
          grain = .024*detail.g;
          vec3 pigment = lot<.5 ? c : lot<1.5 ? vec3(.051,.297,.56) : vec3(.058,.43,.26);
          float foot = smoothstep(.837,.969,shop.y);
          float neck = smoothstep(1.09,1.202,shop.y);
          diffuseColor.rgb = pigment*(.67+.51*foot-.33*neck);
          if (shop.x<.646) {
            float band = 1.-smoothstep(.012,.018+aaShop,abs(shop.y-.921));
            float gloss = length((shop.xy-vec2(.555,1.057))*vec2(1.,.49));
            float highlight = (1.-smoothstep(.012,.029+aaShop,gloss))*step(shop.z,.03);
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.94,.63,.24),.84*band);
            diffuseColor.rgb += vec3(.47,.63,.64)*highlight;
          }
        } else if (fruit) {
          // Keep each fruit recognisable, letting only the ripeness vary.
          wax = true;
          float blush = smoothstep(.923,1.165,shop.y);
          float cluster = smoothstep(.018,.074,abs(shop.z-.019));
          diffuseColor.rgb *= mix(vec3(.64,.47,.34),vec3(1.38,1.39,1.04),blush);
          diffuseColor.rgb *= .65+.35*cluster;
          diffuseColor.rgb += vec3(.14,.04,.006)*blush*vPatina;
          grain = .045*detail.g;
        } else if (c.b>.145 && c.g>.15) {
          // Dyed paper and the shadow of the lid. The tray remains timber.
          if (lot>.5 && c.r<.91) diffuseColor.rgb = mix(c,lot>1.5?c.brg:c.gbr,.55);
          float edge = min(abs(shop.y-.965),abs(shop.y-1.21));
          float recess = 1.-smoothstep(.005,.019+aaShop,edge);
          diffuseColor.rgb *= 1.11+.14*vFacing.y-.51*recess;
          if (shop.y<1.21 && c.r<.86 && vFacing.y<.5) {
            // Two rows of alternating diamond motifs on dyed paper,
            // clear of the raised ribbons, bow and lid.
            float row = floor(shop.y*11.);
            vec2 motif = fract(vec2(9.*(shop.x+shop.z)+.5*row,shop.y*11.))-.5;
            float stamp = 1.-smoothstep(.12,.22+aaShop,abs(motif.x)+abs(motif.y));
            diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.96,.76,.47),
              .62*stamp*(1.-smoothstep(.012,.046,aaShop)));
          }
          if (shop.y>1.285) {
            // Highlight the upper folds, leaving the inner loops amber.
            diffuseColor.rgb *= mix(vec3(.74,.43,.22),vec3(1.18,1.07,.91),vFacing.y);
          }
          grain = .04*detail.g;
        }
      }
    }
  } else {
    grain = detail.g*.06;
    if (shop.y<.92 && shop.z<-.51 && c.g>c.r && c.b>c.r) {
      // Brass-framed round light on the inclined door. The mullions
      // and the annulus use the same centre even on the curved jamb.
      vec2 panel = vec2(shop.x,(shop.y-.536)*1.026);
      float radius = length(panel);
      float ring = 1.-smoothstep(.126,.14+aaShop,radius);
      float pane = 1.-smoothstep(.092,.103+aaShop,radius);
      float rail = 1.-smoothstep(.008,.015+.4*aaShop,min(abs(panel.x),abs(panel.y)));
      vec3 glass = mix(vec3(.108,.41,.63),vec3(.91,.89,.62),smoothstep(-.11,.08,panel.y));
      vec3 frame = mix(vec3(.54,.25,.07),vec3(.96,.69,.28),smoothstep(-.12,.04,panel.y));
      float joint = abs(fract(shop.x*8.+.5)-.5);
      vec3 door = c * (1.-.36*smoothstep(.385,.47+aaShop,joint));
      if (lot>.5) door = mix(door,lot>1.5?door.brg:door.gbr,.77);
      diffuseColor.rgb = mix(door,mix(frame,glass,pane*(1.-rail)),ring);
    } else if (shop.y<1.05 && c.r > 1.7*c.g) {
      // Kiln marks and a sheltered band below the projecting rim.
      float shade = smoothstep(.82,1.05,shop.y);
      diffuseColor.rgb *= (1.-.37*shade)*mix(vec3(.87,.73,.79),vec3(1.21,1.20,1.07),vPatina);
      grain = .098*detail.r;
    } else if (shop.y>1.51 && c.b>c.r*1.6 && c.b>c.g) {
      diffuseColor.rgb *= mix(vec3(.79,.81,1.12),vec3(1.27,1.17,.91),vPatina);
      glaze = true;
    }
  }
`;
