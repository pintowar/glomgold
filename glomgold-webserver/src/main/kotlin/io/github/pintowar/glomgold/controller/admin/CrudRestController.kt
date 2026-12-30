package io.github.pintowar.glomgold.controller.admin

import io.github.pintowar.glomgold.dto.RefinePaginateQuery
import io.github.pintowar.glomgold.repo.EntityRepository
import io.micronaut.data.repository.jpa.criteria.PredicateSpecification
import io.micronaut.http.HttpResponse
import io.micronaut.http.annotation.Body
import io.micronaut.http.annotation.Delete
import io.micronaut.http.annotation.Get
import io.micronaut.http.annotation.Patch
import io.micronaut.http.annotation.PathVariable
import io.micronaut.http.annotation.Post
import io.micronaut.http.annotation.RequestBean

abstract class CrudRestController<E : Any, DTO : Any, ID : Any>(
    private val repository: EntityRepository<E, ID>
) {
    abstract fun entityToDto(entity: E): DTO

    abstract fun dtoToEntity(dto: DTO): E

    @Get("/{?_start,_end,_sort,_order}")
    open suspend fun index(
        @RequestBean pagination: RefinePaginateQuery
    ): HttpResponse<List<DTO>> {
        val params = pagination.filterParams()
        val page = repository.findAll(predicates(params), pagination.paginate())
        return HttpResponse.ok(page.map(::entityToDto).toList()).header("X-Total-Count", "${page.totalSize}")
    }

    @Post("/")
    open suspend fun create(
        @Body dto: DTO
    ): HttpResponse<DTO> =
        repository
            .save(dtoToEntity(dto))
            .let { HttpResponse.ok(entityToDto(it)) }

    @Get("/{id}")
    suspend fun read(
        @PathVariable id: ID
    ): HttpResponse<DTO> =
        repository
            .findById(id)
            .let { if (it != null) HttpResponse.ok(entityToDto(it)) else HttpResponse.notFound() }

    @Patch("/{id}")
    open suspend fun update(
        @PathVariable id: ID,
        @Body dto: DTO
    ): HttpResponse<DTO> =
        repository
            .findById(id)
            ?.let { entity ->
                repository.update(updateEntityFromDto(entity, dto)).let { HttpResponse.ok(entityToDto(it)) }
            } ?: HttpResponse.notFound()

    @Delete("/{id}")
    open suspend fun delete(
        @PathVariable id: ID
    ): Int = repository.deleteById(id)

    /**
     * By default, this function is the same as [dtoToEntity], however if any customization is needed, this function
     * can be overrided for further customizations.
     *
     * @param entity found on the database.
     * @param dto information sent to update the loaded [entity].
     *
     * @return the new entity to be persisted.
     */
    open fun updateEntityFromDto(
        entity: E,
        dto: DTO
    ): E = dtoToEntity(dto)

    open fun predicates(params: Map<String, List<String>>): PredicateSpecification<E> {
        val specs =
            params
                .mapValues { (_, v) -> v.filter { it.isNotEmpty() }.distinct() }
                .filterValues { it.isNotEmpty() }
                .map { (k, v) ->
                    PredicateSpecification<E> { root, _ -> root.get<Any>(k).`in`(v) }
                }

        return specs.reduceOrNull { acc, it -> acc.and(it) }
            ?: PredicateSpecification<E> { _, cb -> cb.conjunction() }
    }
}