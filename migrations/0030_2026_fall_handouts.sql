INSERT INTO conference_handout_events (slug,title,year,season,event_date,published)
VALUES ('2026-fall','2026 추계 학술대회',2026,'fall','2026-09-13',1);

INSERT INTO conference_handout_files (id,event_slug,category,title,description,file_name,object_key,byte_size,position) VALUES
  ('2026-fall-complete','2026-fall','complete','통합 자료 PDF','A룸·B룸 전 세션, 통합 필수강의, 런천 심포지엄을 하나의 PDF로 제공합니다.','2026 추계 학술대회 통합 자료 PDF.pdf','conference-handouts/2026-fall/2026-fall-complete.pdf',110431725,0),
  ('2026-fall-a1','2026-fall','a','A룸 세션 1','황지영  ·  꼭 알아야 할 요천추의 영상소견(CT, MRI)
이정환  ·  요천추 주사와 시술 노하우(증례 위주)
송대훈  ·  방문진료와 재택의료 시작하기','2026 추계 학술대회 A룸 세션 1.pdf','conference-handouts/2026-fall/2026-fall-a1.pdf',17253914,10),
  ('2026-fall-a2','2026-fall','a','A룸 세션 2','김영모  ·  요천추 초음파 시연(Advanced Level)  [발표자료 없음]
이종진  ·  무릎 통증 환자에게 PDRN 잘 알고 잘 사용하기','2026 추계 학술대회 A룸 세션 2.pdf','conference-handouts/2026-fall/2026-fall-a2.pdf',5426355,20),
  ('2026-fall-a3','2026-fall','a','A룸 세션 3','최승호  ·  스포츠 현장에서 시행되는 코어운동, 보강운동의 실제 및 적용 사례
임길병  ·  골프손상의 재활(예방, 진단, 치료)
윤영권  ·  축구손상의 재활(예방, 진단, 치료)','2026 추계 학술대회 A룸 세션 3.pdf','conference-handouts/2026-fall/2026-fall-a3.pdf',10330797,30),
  ('2026-fall-b1','2026-fall','b','B룸 세션 1','김여주  ·  꼭 알아야 할 고관절, 슬관절, 족관절의 영상소견(CT, MRI)
강대명  ·  요추와 하지에서 놓치지 말아야 할 X-ray 소견
정회창  ·  요추와 하지 통증에 유용한 주사 치료법(증례 위주)','2026 추계 학술대회 B룸 세션 1.pdf','conference-handouts/2026-fall/2026-fall-b1.pdf',22008440,40),
  ('2026-fall-b2','2026-fall','b','B룸 세션 2','이우석  ·  인공관절(고관절, 슬관절) 수술, 어떻게 이뤄지나?
민경훈  ·  THR, TKR 후 재활치료 및 주의사항','2026 추계 학술대회 B룸 세션 2.pdf','conference-handouts/2026-fall/2026-fall-b2.pdf',10881635,50),
  ('2026-fall-b3','2026-fall','b','B룸 세션 3','정민지  ·  고관절, 족관절 초음파 시연(Advanced Level)  [발표자료 없음]
김용훈  ·  발목과 발 통증에 효과적인 주사치료 총정리(증례 위주)
김병희  ·  요천추 통증/밸런스 치료, CIR','2026 추계 학술대회 B룸 세션 3.pdf','conference-handouts/2026-fall/2026-fall-b3.pdf',14843944,60),
  ('2026-fall-required','2026-fall','required','통합 필수강의','최문진(자료) · 정현주(포스터)  ·  약물감시 체계와 한국의약품안전관리원의 역할
우미연  ·  의료기사법 개정안의 법적 쟁점','2026 추계 학술대회 통합 필수강의.pdf','conference-handouts/2026-fall/2026-fall-required.pdf',20318105,70),
  ('2026-fall-a-luncheon','2026-fall','extra','A룸 런천 심포지엄','A룸 런천 심포지엄','2026 추계 학술대회 A룸 런천 심포지엄.pdf','conference-handouts/2026-fall/2026-fall-a-luncheon.pdf',5182651,80),
  ('2026-fall-b-luncheon','2026-fall','extra','B룸 런천 심포지엄','B룸 런천 심포지엄','2026 추계 학술대회 B룸 런천 심포지엄.pdf','conference-handouts/2026-fall/2026-fall-b-luncheon.pdf',4119931,90);
