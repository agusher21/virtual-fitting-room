export type Garment = {
  id: string;
  name: string;
  detail: string;
  price: string;
  image: string; // public path of the garment photo
  demoResult: string; // public path of the pre-generated Clothsy try-on on the demo photo
  tryonId: string; // Clothsy try-on id behind the demo result
  // 3D mannequin colourway for this outfit
  top: string;
  topSecondary: string;
  sleeves: string;
  trousers: string;
  jacket: boolean;
};

export const DEMO_PERSON = "/demo/person-display.jpg";

export const GARMENTS: Garment[] = [
  {
    id: "white-tee",
    name: "White Crew-Neck Tee",
    detail: "100% cotton · Classic fit · Short sleeve",
    price: "Rp 89.000",
    image: "/garments/white-tee.jpg",
    demoResult: "/demo/tryon-white-tee-display.jpg",
    tryonId: "d1da9665-a82f-4dd6-b17f-e84e973be9b3",
    top: "#f5f5f2",
    topSecondary: "#e8e8e4",
    sleeves: "#f5f5f2",
    trousers: "#17181c",
    jacket: false,
  },
  {
    id: "denim-jacket",
    name: "Denim Trucker Jacket",
    detail: "Medium wash · Copper buttons · Chest flap pockets",
    price: "Rp 459.000",
    image: "/garments/denim-jacket.jpg",
    demoResult: "/demo/tryon-denim-jacket-display.jpg",
    tryonId: "64469900-515f-451a-a3e7-9ba087316b71",
    top: "#ffffff",
    topSecondary: "#dfe3e8",
    sleeves: "#3d6b9e",
    trousers: "#17181c",
    jacket: true,
  },
  {
    id: "navy-oxford",
    name: "Navy Oxford Shirt",
    detail: "Oxford cotton · Button-down collar · Chest pocket",
    price: "Rp 329.000",
    image: "/garments/navy-oxford.jpg",
    demoResult: "/demo/tryon-navy-oxford-display.jpg",
    tryonId: "a7806fd6-99fc-4725-aef1-ce3f3e309f88",
    top: "#1d2f57",
    topSecondary: "#16233f",
    sleeves: "#1d2f57",
    trousers: "#17181c",
    jacket: false,
  },
];
