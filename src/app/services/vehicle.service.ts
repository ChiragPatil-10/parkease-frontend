import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ApiService } from './api.service';
import { VEHICLE_API, VEHICLE_TYPE_REQUEST_VALUE } from '../constants/vehicle.constants';
import { ApiResponse } from '../models/api-response.model';
import { CreateVehicleRequest, VehicleResponse } from '../models/vehicle/vehicle.model';

@Injectable({ providedIn: 'root' })
export class VehicleService {
  private readonly api = inject(ApiService);

  getMyVehicles(): Observable<ApiResponse<VehicleResponse[]>> {
    return this.api.get<VehicleResponse[]>(VEHICLE_API.my);
  }

  /** Only the owning driver may read it (403 otherwise). */
  getVehicleById(vehicleId: string): Observable<ApiResponse<VehicleResponse>> {
    return this.api.get<VehicleResponse>(VEHICLE_API.byId(vehicleId));
  }

  createVehicle(request: CreateVehicleRequest): Observable<ApiResponse<VehicleResponse>> {
    return this.api.post<VehicleResponse>(VEHICLE_API.create, {
      ...request,
      vehicleType: VEHICLE_TYPE_REQUEST_VALUE[request.vehicleType],
    });
  }

  /** Refused with 409 while the vehicle has an active booking, and with 503 when that can't be checked. */
  deleteVehicle(vehicleId: string): Observable<ApiResponse<null>> {
    return this.api.delete<null>(VEHICLE_API.byId(vehicleId));
  }
}
