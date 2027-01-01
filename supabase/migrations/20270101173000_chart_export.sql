-- Generate the selection chart for a reading without an auth check.
-- Used only by the `chart` Edge Function (service role) behind a signed URL.
-- Same drawing logic as public.chart(reading), which stays owner-only.
create or replace function public.chart_export(reading bigint)
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
 r jsonb; q float8; lpm float8; lo float8; sizes int[]; s text; pts text; y float8; x float8; tin float8; a float8; b float8;
 i int; v float8; m int; wb int; ya float8; yb float8;
begin
 select result into r from public.readings where id=reading;
 if r is null then raise exception 'Reading not found.'; end if;
 q := (r->>'flow_m3h')::float8; tin := (r->>'inlet_c')::float8; lpm := q*1000/60;
 if q<90 then sizes := '{3,5,8,10,15,20,25,30,40,50,60,70,80}'; lo := 20;
 elsif q<2100 then sizes := '{80,100,125,150,200,225,250,300,350,400,450,500,600,700,800,900,1000,1200,1500,1800,2000}'; lo := 400;
 else sizes := '{300,350,400,450,500,600,700,800,1000,1200,1500,1800,2000,2500,3000,3500,4000,4500,5000,6000}'; lo := 1200;
 end if;
 s := '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 952 1240" width="952" height="1240" font-family="Times New Roman,serif" font-size="11"><rect width="952" height="1240" fill="#fff"/><path stroke="#000" fill="none" d="';
 for i in 0..27 loop s := s||format('M%s 651V1215',round((480-i*14.32)::numeric,1)); end loop;
 for i in 0..21 loop s := s||format('M93.4 %sH866.5',round((1215-i*26.86)::numeric,1)); end loop;
 for i in 0..18 loop s := s||format('M%s 87V1215',round((480+i*21.47)::numeric,1)); end loop;
 s := s||'M480 87H866.5M480 651H866.5"/>';
 for m in 1..5 loop
  foreach v in array '{1,1.5,2,3,4,5,6,7,8,9}'::float8[] loop
   v := v*10^m;
   if v>=lo and v<=lo*100 then
    y := 651-282*log(v/lo);
    s := s||format('<path stroke="#000" d="M480 %1$sH866.5"/>',round(y::numeric,1));
    if v>lo and left(v::text,1) not in ('7','9') and v::text not like '15%' then s := s||format('<text x="872" y="%s">%s</text>',round((y+4)::numeric,1),v); end if;
   end if;
  end loop;
 end loop;
 s := s||'<text x="872" y="76">LPM</text>';
 foreach m in array sizes loop
  select string_agg(format('%s,%s',round((480+g*0.5*21.47)::numeric,1),round((651-282*log(m*private.per_rt(g*0.5)*1000/60/lo))::numeric,1)),' ' order by g) into pts from generate_series(0,36) g;
  s := s||format('<polyline fill="none" stroke="#00f" stroke-width="1.8" points="%s"/><text x="474" y="%s" text-anchor="end">%s RT</text>',pts,split_part(split_part(pts,' ',1),',',2),m);
 end loop;
 for i in 2..22 loop
  select string_agg(format('%s,%s',round((480+xx*21.47)::numeric,1),round((1215-yy*26.86)::numeric,1)),' ' order by yy),max(yy) into pts,y
   from (select g*0.05 as yy, private.xq(g*0.05,i) as xx from generate_series(0,420) g) t where xx between 0 and 18;
  s := s||format('<polyline fill="none" stroke="#00f" stroke-width="1.8" points="%s"/>',pts);
  if i%2=0 then s := s||format('<text x="869" y="%s">R %s C</text>',split_part(split_part(pts,' ',-1),',',2),i); end if;
 end loop;
 foreach wb in array '{31,28,24}'::int[] loop
  a := (private.yq(wb,40)-private.yq(wb,30))/10; b := private.yq(wb,30)-a*30;
  ya := greatest(0,a*57+b); yb := least(21,a*30+b);
  s := s||format('<path stroke="#00f" stroke-width="1.8" d="M%s %sL%s %s"/><text fill="#00f" x="%s" y="%s" text-anchor="%s">%s</text>',
   round((480-((ya-b)/a-30)*14.32)::numeric,1),round((1215-ya*26.86)::numeric,1),round((480-((yb-b)/a-30)*14.32)::numeric,1),round((1215-yb*26.86)::numeric,1),
   case wb when 31 then 460 else 485 end,round((1215-yb*26.86-4)::numeric,1),case wb when 31 then 'end' else 'start' end,case wb when 31 then 'Ambient W.B. 31 C' else wb::text end) ;
 end loop;
 foreach m in array '{30,35,40,45,50,55,57}'::int[] loop s := s||format('<text fill="#00f" x="%s" y="1226" text-anchor="middle">%s</text>',round((480-(m-30)*14.32)::numeric,1),m); end loop;
 s := s||'<text fill="#00f" x="280" y="1238" text-anchor="middle">Inlet water temp. (C)</text>';
 y := private.yq((r->>'wet_bulb_c')::float8,tin); x := private.xq(y,(r->>'range_c')::float8);
 if x between 0 and 18 and y between 0 and 21 then
  s := s||format('<polyline fill="none" stroke="#f00" stroke-width="3" stroke-dasharray="3 3" points="%1$s,1215 %1$s,%2$s %3$s,%2$s %3$s,%4$s 866.5,%4$s"/>',
   round((480-(tin-30)*14.32)::numeric,1),round((1215-y*26.86)::numeric,1),round((480+x*21.47)::numeric,1),round((651-282*log(lpm/lo))::numeric,1));
 end if;
 s := s||format('<g font-size="14"><text x="93" y="105" font-size="20">VOLTMECH ENGINEERING</text><text x="93" y="122" font-size="16">Selection Chart</text><text x="93" y="138">Model total capacity RT %s</text><text x="93" y="154">Inlet Temp. (C) %s</text><text x="93" y="169">Outlet Temp. (C) %s</text><text x="93" y="185">Range /Appr (C) %s / %s</text><text x="93" y="200">Ambient (W.B.) %s</text><text x="93" y="216">Flow rate (LPM) %s</text>',
  r->>'capacity',r->>'inlet_c',r->>'outlet_c',r->>'range_c',r->>'approach_c',r->>'wet_bulb_c',round(lpm::numeric,2));
 i := 0;
 for r in select * from jsonb_array_elements(r->'options') loop
  i := i+1; s := s||format('<text x="93" y="%s" font-size="16">%s. %s RT x %s CELLS = %s RT</text>',230+i*22,i,r->>'size',r->>'cells',r->>'total');
 end loop;
 return s||'</g></svg>';
end $function$;

revoke all on function public.chart_export(bigint) from public;
revoke all on function public.chart_export(bigint) from anon, authenticated;
grant execute on function public.chart_export(bigint) to service_role;
notify pgrst, 'reload schema';
