/** PROTOTYPE rig layout. The artist can replace the asset set and ratios without
 * rewriting the FK solver. Each pivot/end is a normalized coordinate in its own texture.
 * The current left arm is a temporary single piece; new art needs a full chain.
 */
export const BAYUN_LAYOUT={
 logical:{width:600,height:530,offset:[-165,-4]},
 hip:[456,369],
 torso:{part:"torso",scale:.75,pivot:[.5,.60]},
 joints:{neck:[.53,.10],left:[.23,.25],right:[.74,.22],tail:[.16,.72]},
 tail:{part:"tail",scale:.79,pivot:[.86,.91]},
 feet:[{part:"foot_l",anchor:[396,465],scale:.27,angle:-5,pivot:[.55,.20]},{part:"foot_r",anchor:[504,465],scale:.28,angle:5,pivot:[.37,.21]}],
 head:{part:"head",scale:.54,pivot:[.54,.79],atlasCrop:[24,0,471,478]},
 arms:{
  left:{legacy:{part:"left_arm",scale:.49,pivot:[.68,.17]}},
  right:{
   upper:{part:"upper",scale:.37,pivot:[.19,.18],end:[.76,.78]},
   forearm:{part:"forearm",scale:.43,pivot:[.13,.52],end:[.80,.47]},
   palm:{part:"paw",scale:.30,pivot:[.23,.83],end:[.66,.24]},
   fabric:{part:"sleeve-mesh",size:[550,184],grid:[22,4],shoulder:.09,elbow:.51,wrist:.91,centerY:.53,blend:42,thickness:1.08},
   // Painter's order: palm first, continuous fabric overlaps the wrist; torso covers shoulder.
   layer:"behindTorso"
  }
 }
};
