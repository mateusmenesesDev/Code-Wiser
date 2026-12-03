import { useCallback } from 'react';
import { toast } from 'sonner';
import { useIsTemplate } from '~/common/hooks/useIsTemplate';
import { api } from '~/trpc/react';

export const useSprintMutations = ({ projectId }: { projectId: string }) => {
	const utils = api.useUtils();
	const isTemplate = useIsTemplate();

	const invalidateSprintList = useCallback(() => {
		utils.sprint.getAllByProjectId.invalidate({
			projectId,
			isTemplate
		});
	}, [projectId, isTemplate, utils]);

	const invalidateSprints = useCallback(() => {
		invalidateSprintList();
		utils.task.getAllByProjectId.invalidate({ projectId, isTemplate });
		utils.kanban.getKanbanData.invalidate({ projectId });
		utils.sprint.getMetrics.invalidate({ projectId });
		if (isTemplate) {
			utils.projectTemplate.getById.invalidate({ id: projectId });
		} else {
			utils.project.getById.invalidate({ id: projectId });
		}
	}, [invalidateSprintList, projectId, isTemplate, utils]);

	const createSprint = api.sprint.create.useMutation({
		onSuccess: () => {
			invalidateSprintList();
			toast.success('Sprint created successfully');
		},
		onError: (error) => {
			toast.error(error.message);
		}
	});

	const deleteSprint = api.sprint.delete.useMutation({
		onMutate: async ({ id }) => {
			const previousSprints = utils.sprint.getAllByProjectId.getData({
				projectId,
				isTemplate
			});

			utils.sprint.getAllByProjectId.setData(
				{ projectId, isTemplate },
				(old) => {
					if (!old) return [];
					const newSprints = old.filter((s) => s.id !== id);
					return newSprints;
				}
			);

			return { previousSprints };
		},
		onSettled: () => {
			invalidateSprints();
		},
		onSuccess: () => {
			toast.success('Sprint deleted successfully');
		},
		onError: (_err, _sprint, ctx) => {
			toast.error('Failed to delete sprint');
			utils.sprint.getAllByProjectId.setData(
				{ projectId, isTemplate },
				ctx?.previousSprints
			);
		}
	});

	const updateSprint = api.sprint.update.useMutation({
		onMutate: async (updatedSprint) => {
			const previousSprints = utils.sprint.getAllByProjectId.getData({
				projectId,
				isTemplate
			});

			utils.sprint.getAllByProjectId.setData(
				{ projectId, isTemplate },
				(old) => {
					if (!old) return [];
					return old.map((sprint) => {
						if (sprint.id !== updatedSprint.id) return sprint;
						return {
							...sprint,
							title:
								updatedSprint.title === undefined
									? sprint.title
									: updatedSprint.title,
							description:
								updatedSprint.description === undefined
									? sprint.description
									: updatedSprint.description || null,
							startDate:
								updatedSprint.startDate === undefined
									? sprint.startDate
									: updatedSprint.startDate
										? new Date(updatedSprint.startDate)
										: null,
							endDate:
								updatedSprint.endDate === undefined
									? sprint.endDate
									: updatedSprint.endDate
										? new Date(updatedSprint.endDate)
										: null
						};
					});
				}
			);

			return { previousSprints };
		},
		onSettled: () => {
			invalidateSprints();
		},
		onError: (error, _updatedSprint, ctx) => {
			toast.error(error.message);
			utils.sprint.getAllByProjectId.setData(
				{ projectId, isTemplate },
				ctx?.previousSprints
			);
		}
	});

	const startSprint = api.sprint.start.useMutation({
		onSuccess: () => {
			toast.success('Sprint started');
			invalidateSprints();
		},
		onError: (error) => {
			toast.error(error.message);
		}
	});

	const completeSprint = api.sprint.complete.useMutation({
		onSuccess: () => {
			toast.success('Sprint completed. Incomplete tasks moved to backlog.');
			invalidateSprints();
		},
		onError: (error) => {
			toast.error(error.message);
		}
	});

	return {
		createSprint,
		deleteSprint,
		updateSprint,
		startSprint,
		completeSprint
	};
};
