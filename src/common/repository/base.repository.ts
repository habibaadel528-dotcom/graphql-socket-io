import { ApplyBasicCreateCasting, CreateOptions, DeepPartial, FlattenMaps, HydratedDocument, Model, MongooseBaseQueryOptions, MongooseUpdateQueryOptions, PopulateOptions, ProjectionType, QueryFilter, QueryOptions, Require_id, UpdateQuery, UpdateWriteOpResult } from "mongoose"
import * as mongodb from "mongodb"
import { IPaginate } from "../interface"

type createObjectType<TRawDocType> = DeepPartial<ApplyBasicCreateCasting<Require_id<TRawDocType>>>

export class BaseRepository<TRawDocType> {
  constructor(private model: Model<TRawDocType>) { }

  async create({ data }: { data: createObjectType<TRawDocType> }): Promise<HydratedDocument<TRawDocType>>
  async create({ data, options }: { data: createObjectType<TRawDocType>[], options?: CreateOptions }): Promise<HydratedDocument<TRawDocType>[]>

  async create({ data, options }: { data: createObjectType<TRawDocType> | createObjectType<TRawDocType>[], options?: CreateOptions }): Promise<HydratedDocument<TRawDocType> | HydratedDocument<TRawDocType>[]> {
    if (Array.isArray(data)) return await this.model.create(data as any, options)
    return await this.model.create(data as any) as HydratedDocument<TRawDocType>
  }

  async findOne({
    filter, projection, options
  }: {
    filter: QueryFilter<TRawDocType>,
    projection?: ProjectionType<TRawDocType> | null | undefined,
    options?: QueryOptions<TRawDocType> & mongodb.Abortable | null | undefined
  }): Promise<HydratedDocument<TRawDocType> | FlattenMaps<TRawDocType> | null> {
    let query = this.model.findOne(filter, projection)

    if (options?.populate) {
      query.populate(options.populate as PopulateOptions[])
    }

    if (options?.lean) {
      query.lean(options.lean)
    }

    return await query.exec()
  }

  async findById({
    id, projection, options
  }: {
    id: mongodb.ObjectId | any,
    projection?: ProjectionType<TRawDocType> | null | undefined,
    options?: QueryOptions<TRawDocType> & mongodb.Abortable | null | undefined
  }): Promise<HydratedDocument<TRawDocType> | FlattenMaps<TRawDocType> | null> {
    let query = this.model.findById(id, projection)

    if (options?.populate) {
      query.populate(options.populate as PopulateOptions[])
    }

    if (options?.lean) {
      query.lean(options.lean)
    }

    return await query.exec()
  }

  async find({ filter = {}, projection, options }: {
    filter?: QueryFilter<TRawDocType>,
    projection?: ProjectionType<TRawDocType> | null | undefined,
    options?: QueryOptions<TRawDocType> | null | undefined
  }) {
    let query = this.model.find(filter, projection)

    if (options?.populate) {
      query.populate(options.populate as PopulateOptions[])
    }

    if (options?.sort) {
      query.sort(options.sort)
    }

    if (options?.limit) {
      query.limit(options.limit)
    }

    return await query.exec()
  }

  async pagination({ filter = {}, projection, options, page, limit }: {
    filter?: QueryFilter<TRawDocType>,
    projection?: ProjectionType<TRawDocType> | null | undefined,
    options?: QueryOptions<TRawDocType> | null | undefined,
    page?: number,
    limit?: number
  }): Promise<IPaginate<TRawDocType>> {
    page = page && page > 0 ? page : 1
    limit = limit && limit > 0 ? limit : 10
    let skip = (page - 1) * limit

    let data = this.model.find(filter, projection).limit(limit)

    if (options?.populate) {
      data.populate(options.populate as PopulateOptions[])
    }

    if (skip) {
      data.skip(skip)
    }

    if (options?.sort) {
      data.sort(options.sort)
    }

    let count = await this.model.countDocuments(filter)
    let totalPages = Math.ceil(count / limit)
    let hasNextPage = page != totalPages && totalPages > 0
    let result = await data.lean().exec() as TRawDocType[]

    return { data :result , meta: { count, totalPages, currentPage: page, hasNextPage, hasPreviousPage: page != 1 , page } }
  }

  async countDocument({filter , options}:{
    filter?: QueryFilter<TRawDocType>,
    options?: (mongodb.CountOptions & MongooseBaseQueryOptions<TRawDocType>) | null
  }): Promise<number> {
    return await this.model.countDocuments(filter, options)
  }

  async updateOne({ filter, update , options }: {
    filter: QueryFilter<TRawDocType>,
    update: UpdateQuery<TRawDocType>,
    options?: (mongodb.UpdateOptions & MongooseUpdateQueryOptions<TRawDocType>) | null
  }) : Promise<UpdateWriteOpResult> {
    return await this.model.updateOne(filter, update, options )
  }

  async updateMany({ filter, update , options }: {
    filter: QueryFilter<TRawDocType>,
    update: UpdateQuery<TRawDocType>,
    options?: (mongodb.UpdateOptions & MongooseUpdateQueryOptions<TRawDocType>) | null
  }) : Promise<UpdateWriteOpResult> {
    return await this.model.updateMany(filter, update, options )
  }

  async findOneAndUpdate({ filter, update , options }:{
    filter?: QueryFilter<TRawDocType>,
    update?: UpdateQuery<TRawDocType>,
    options?: QueryOptions<TRawDocType> | null
  }){
    return await this.model.findOneAndUpdate(filter, update,{...options , returnDocument:"after"})
  }

  async findByIdAndUpdate({ id, update , options }:{
    id?: mongodb.ObjectId | any,
    update?: UpdateQuery<TRawDocType>,
    options?: QueryOptions<TRawDocType> | null
  }){
    return await this.model.findByIdAndUpdate(id, update,{...options , returnDocument:"after"})
  }

  async deleteOne({ filter , options }: {
    filter?: QueryFilter<TRawDocType>,
    options?: (mongodb.DeleteOptions & MongooseBaseQueryOptions<TRawDocType>) | null
  }) : Promise<mongodb.DeleteResult> {
    return await this.model.deleteOne(filter, options )
  }

  async deleteMany({ filter , options }: {
    filter?: QueryFilter<TRawDocType>,
    options?: (mongodb.DeleteOptions & MongooseBaseQueryOptions<TRawDocType>) | null
  }) : Promise<mongodb.DeleteResult> {
    return await this.model.deleteMany(filter, options )
  }

  async findOneAndDelete({ filter , options }:{
      filter?: QueryFilter<TRawDocType> | null,
      options?: QueryOptions<TRawDocType> | null
  }){
    return await this.model.findOneAndDelete(filter,options)
  }

  async findByIdAndDelete({ id , options }:{
    id?: mongodb.ObjectId | any,
    options?: QueryOptions<TRawDocType> | null
  }){
    return await this.model.findByIdAndDelete(id, options)
  }
}
