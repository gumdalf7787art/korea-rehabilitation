import {notFound} from "next/navigation";
import {requireStaff,portalEnv} from "../../../../lib/portal";
import Desk from "./station";
export default async function Page({params}){
  await requireStaff();
  const {id}=await params,{DB}=await portalEnv();
  const event=await DB.prepare("SELECT title,json_extract((SELECT value FROM json_each(e.content_blocks) WHERE json_extract(value,'$.type')='image' LIMIT 1),'$.key') AS poster FROM events e WHERE id=? AND is_test=0").bind(id).first();
  if(!event) notFound();
  return <Desk id={id} title={event.title} poster={event.poster?"/api/conference-media/"+encodeURIComponent(event.poster):"/media/conference-autumn.webp"}/>;
}
