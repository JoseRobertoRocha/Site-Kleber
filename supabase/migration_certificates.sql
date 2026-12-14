-- Rodar uma vez no SQL Editor do Supabase.
-- Adiciona: certificados gerenciaveis pelo painel (aba "Certificados").

create table if not exists public.certificates (
  id             uuid primary key default gen_random_uuid(),
  title          text not null,
  issuer         text not null default '',
  image_url      text,
  file_url       text,
  published      boolean not null default true,
  display_order  integer not null default 0,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

create index if not exists certificates_published_order_idx
  on public.certificates (published, display_order);

drop trigger if exists certificates_set_updated_at on public.certificates;
create trigger certificates_set_updated_at
  before update on public.certificates
  for each row execute function public.set_updated_at();

alter table public.certificates enable row level security;

drop policy if exists "public read published certificates" on public.certificates;
create policy "public read published certificates"
  on public.certificates for select
  using (published = true);

drop policy if exists "authenticated manage certificates" on public.certificates;
create policy "authenticated manage certificates"
  on public.certificates for all
  to authenticated
  using (true)
  with check (true);

alter publication supabase_realtime add table public.certificates;

-- Seed: os 5 certificados que hoje estao fixos no HTML (arquivos ja estao
-- no repositorio em img/Curriculo). So insere se a tabela estiver vazia.
insert into public.certificates (title, issuer, image_url, file_url, display_order)
select * from (values
  ('Google Adwords',                 'ComSchool', 'img/Curriculo/CertificadoGoogle.png',    'img/Curriculo/Cert-GoogleAds.pdf',          1),
  ('Facebook Marketing',             'ComSchool', 'img/Curriculo/CertificadoFacebook.png',  'img/Curriculo/Cert-facebookmarketing.pdf',  2),
  ('Instagram Ads',                  'ComSchool', 'img/Curriculo/CertificadoInstagram.png', 'img/Curriculo/Cert-InstagramAds.pdf',       3),
  ('Youtubers',                      'ComSchool', 'img/Curriculo/CertificadoYoutube.png',   'img/Curriculo/Cert-YouTuber.pdf',           4),
  ('Bacharel em Comunicação Social', 'FAAP',      'img/Curriculo/Conclusão-faculdade.jpeg', 'img/Curriculo/Conclusão-faculdade.jpeg',    5)
) as seed(title, issuer, image_url, file_url, display_order)
where not exists (select 1 from public.certificates);
