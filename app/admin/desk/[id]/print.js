function escape(value) {
  return String(value).replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;").replaceAll('"',"&quot;");
}
const style="*{box-sizing:border-box}body{font:14px system-ui,sans-serif;color:#122947;margin:0}main{display:grid;grid-template-columns:repeat(3,1fr)}article{text-align:center;border:1px dashed #bbb;padding:3mm;break-inside:avoid;overflow-wrap:anywhere}svg{width:32mm;height:32mm;display:block;margin:auto}strong,small{display:block}strong{font-size:18px}@page{size:A4;margin:8mm}@media print{button{display:none}}";
export async function downloadTickets(rows,title,onProgress){
  const QRCode=(await import("qrcode")).default;
  const parts=['<!doctype html><html lang="ko"><meta charset="utf-8"><title>'+escape(title)+' 등록 QR</title><style>'+style+'</style><button onclick="window.print()">인쇄 / PDF 저장</button><main>'];
  for(let i=0;i<rows.length;i++){
    const row=rows[i];
    const svg=await QRCode.toString(row.qr_token,{type:"svg",margin:4});
    parts.push("<article><small>"+escape(title)+"</small>"+svg+"<strong>"+escape(row.name)+"</strong>"+escape(row.organization)+"</article>");
    if(i%25===0){onProgress(i+1);await new Promise(resolve=>setTimeout(resolve,0));}
  }
  parts.push("</main></html>");
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob(parts,{type:"text/html;charset=utf-8"}));
  a.download=title+"_등록QR_인쇄.html";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
}
export function printLabel(row){
  const frame=document.createElement("iframe");
  frame.style.cssText="position:fixed;width:1px;height:1px;bottom:0;border:0";
  frame.onload=()=>{frame.contentWindow.onafterprint=()=>frame.remove();frame.contentWindow.print();};
  frame.srcdoc='<meta charset="utf-8"><style>@page{margin:3mm}body{text-align:center;font:16pt system-ui}strong{display:block;font-size:24pt}</style><strong>'+escape(row.name)+'</strong>'+escape(row.organization);
  document.body.append(frame);
}
