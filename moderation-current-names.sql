-- Corrige nomes já armazenados que falhariam na validação pública atual.
update public.patio_careers
set company='Minha Concessionária',
    state=jsonb_set(state,'{company}',to_jsonb('Minha Concessionária'::text),true),
    updated_at=now()
where not private.patio_text_ok(company,32);

update public.patio_player_profiles
set player_name='Jogador Pátio',updated_at=now()
where not private.patio_text_ok(player_name,32);

update public.patio_player_profiles
set company='Minha Concessionária',updated_at=now()
where not private.patio_text_ok(company,32);
