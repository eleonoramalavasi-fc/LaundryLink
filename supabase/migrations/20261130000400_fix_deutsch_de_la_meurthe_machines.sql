-- Fondation Deutsch de la Meurthe has 2 washers and 2 dryers (reported by a resident).
update public.residences
   set washer_count = 2, dryer_count = 2, typical_in_use = 1
 where name = 'Fondation Deutsch de la Meurthe';
