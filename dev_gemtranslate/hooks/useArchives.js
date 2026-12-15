import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, unwrap } from '../lib/api';

export function useArchives() {
	return useQuery({
		queryKey: ['archives'],
		queryFn: async () => unwrap(await api.get('archives')) || [],
	});
}

export function useSaveArchiveTranslation() {
	const qc = useQueryClient();
	return useMutation({
		mutationFn: async ({ postType, lang, payload }) =>
			unwrap(await api.put(`archives/${postType}/translations/${lang}`, payload)),
		onSuccess: (rows) => {
			qc.setQueryData(['archives'], rows);
			// Template progress counts the archive fields.
			qc.invalidateQueries({ queryKey: ['patterns', 'items'] });
		},
	});
}
