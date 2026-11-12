export const rooms=[];
export function createFittingRoom(container,gender) {
  const room={container,gender,looks:[],rotations:[],disposals:0,show(look){this.looks.push(look);},rotate(angle){this.rotations.push(angle);},wave(){},walk(){},dispose(){this.disposals++;}};
  rooms.push(room);return room;
}
