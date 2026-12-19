// Immutable media metadata, not upload or public URL authorization.
const idPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const shaPattern=/^[0-9a-f]{64}$/;
export function validMediaManifest(value){
 if(!Array.isArray(value)||value.length>1)return false;
 return value.every(item=>item&&typeof item.assetId==="string"&&idPattern.test(item.assetId)&&
   typeof item.sha256==="string"&&shaPattern.test(item.sha256)&&item.mime==="image/jpeg"&&
   Number.isSafeInteger(item.bytes)&&item.bytes>0&&item.bytes<=8*1024*1024&&
   Number.isSafeInteger(item.width)&&item.width>=320&&item.width<=1440&&
   Number.isSafeInteger(item.height)&&item.height>0&&item.width/item.height>=0.8&&item.width/item.height<=1.91&&
   typeof item.altText==="string"&&item.altText.length<=1000&&typeof item.rightsConfirmed==="boolean"&&item.rightsConfirmed===true);
}
export function snapshotMedia(value=[]){
 return value.map(({assetId,sha256,mime,bytes,width,height,altText,rightsConfirmed})=>({assetId,sha256,mime,bytes,width,height,altText,rightsConfirmed}));
}
