// Shared by the Magnetic Dock shelf, embedded instruments and Orbit.
// Mode numbers are part of the field.wgsl / materials.wgsl uniform contract.
window.dockThemes = {
  liquid: {name:'Liquid', description:'Stretch & separate', depth:100, mode:0,
    rim:{smooth:100, radius:26, soften:28}},
  pool: {name:'Pool', description:'One outer rim', depth:200, mode:1, wakeMs:850,
    rim:{smooth:100, radius:38, soften:70, ripples:75}},
  jello: {name:'Jello', description:'Pressed slices', depth:155, mode:3,
    rim:{smooth:100, radius:17, soften:58, stretch:48}},
  reef: {name:'Reef', description:'Molded hardware', depth:0, rigid:true},
  mica: {name:'Mica', description:'Pearl pigment', depth:140, mode:4, rigid:true},
  prism: {name:'Prism', description:'Rigid cut glass', depth:100, mode:2, rigid:true},
  wax: {name:'Beeswax', description:'Warm paraffin', depth:120, mode:5,
    rim:{smooth:90, radius:24, soften:24}},
  sand: {name:'Sand', description:'Wind-raked dunes', depth:135, inset:14, mode:6, rigid:true, wakeMs:680},
};
