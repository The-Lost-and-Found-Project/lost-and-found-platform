import type {Metadata} from "next";

export const metadata:Metadata={
 title:{absolute:"Bimah — Walking Through Scripture"},
 description:"Sign in to Bimah and continue walking through Scripture.",
 applicationName:"Bimah",
 openGraph:{
  title:"Bimah — Walking Through Scripture",
  description:"Read carefully. Discover what is there. Continue your walk through Scripture with Bimah.",
  siteName:"Bimah",
  type:"website"
 },
 twitter:{
  card:"summary",
  title:"Bimah — Walking Through Scripture",
  description:"Continue your walk through Scripture with Bimah."
 },
 robots:{index:true,follow:true},
};

export default function BimahLayout({children}:{children:React.ReactNode}){return children}
