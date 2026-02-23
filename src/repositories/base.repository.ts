// Shared repository helpers for pagination and soft-delete patterns

export interface PaginationParams {
  page: number;
  limit: number;
}

export function paginationArgs(params: PaginationParams) {
  return {
    skip: (params.page - 1) * params.limit,
    take: params.limit,
  };
}

export function buildPagination(
  page: number,
  limit: number,
  total: number,
) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}
