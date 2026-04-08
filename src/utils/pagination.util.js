const pagination = async function (perPage, page, total) {
  perPage = perPage ? parseInt(perPage) : 50;
  page = page ? parseInt(page) : 1;
  let startAt = perPage * (page - 1);
  let totalPages = Math.ceil(total / perPage);

  let nextPage = null;
  if (page < totalPages) nextPage = page + 1;

  let previousPage = null;
  if (page > 1) previousPage = page - 1;

  return {
    total: total,
    totalPages: totalPages,
    current_page: page,
    recPerPage: perPage,
    nextPage: nextPage,
    previousPage: previousPage,
    // startAt: startAt
  };
};

module.exports = {
  pagination,
};
