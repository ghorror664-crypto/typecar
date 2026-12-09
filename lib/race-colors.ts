export const roomCarColors=["gold","blue","lime","red","violet","teal","orange","ice"] as const;
export type RoomCarColor=typeof roomCarColors[number];
export const roomCarTone:Record<RoomCarColor,string>={
 gold:"#ffd475",blue:"#83afff",lime:"#b6e980",red:"#ff867f",violet:"#d7a1ff",teal:"#66ddd2",orange:"#ffaf6f",ice:"#d9e9f6",
};
export const roomCarNames:Record<RoomCarColor,string>={
 gold:"Oltin",blue:"Ko‘k",lime:"Yashil",red:"Qizil",violet:"Binafsha",teal:"Feruza",orange:"To‘q sariq",ice:"Kumush",
};
export function roomCarColor(value:unknown,id:string):RoomCarColor{
 if(roomCarColors.includes(value as RoomCarColor))return value as RoomCarColor;
 let hash=0;
 for(const char of id)hash=(Math.imul(hash,31)+char.charCodeAt(0))>>>0;
 return roomCarColors[hash%roomCarColors.length];
}
