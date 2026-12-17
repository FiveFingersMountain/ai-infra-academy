// Build with nvcc -O2 vector_add.cu -o vector_add, then run ./vector_add.
#include <cuda_runtime.h>

#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <vector>

void check(cudaError_t status) {
    if (status != cudaSuccess) {
        std::fprintf(stderr, "%s\n", cudaGetErrorString(status));
        std::exit(EXIT_FAILURE);
    }
}

__global__ void vector_add(const float* left, const float* right, float* out, int count) {
    const int index = blockIdx.x * blockDim.x + threadIdx.x;
    if (index < count) {
        out[index] = left[index] + right[index];
    }
}

int main() {
    const int block = 256;
    for (int count : {1, 257, 4097, 65536}) {
        const auto bytes = count * sizeof(float);
        std::vector<float> left(count), right(count), out(count);
        for (int i = 0; i < count; ++i) {
            left[i] = (i % 19) / 8.0f;
            right[i] = (i % 23) / 16.0f;
        }
        float *device_left, *device_right, *device_out;
        check(cudaMalloc(&device_left, bytes));
        check(cudaMalloc(&device_right, bytes));
        check(cudaMalloc(&device_out, bytes));
        check(cudaMemcpy(device_left, left.data(), bytes, cudaMemcpyHostToDevice));
        check(cudaMemcpy(device_right, right.data(), bytes, cudaMemcpyHostToDevice));
        vector_add<<<(count + block - 1) / block, block>>>(device_left, device_right, device_out, count);
        check(cudaGetLastError());
        check(cudaMemcpy(out.data(), device_out, bytes, cudaMemcpyDeviceToHost));
        for (int i = 0; i < count; ++i) {
            if (std::fabs(out[i] - (left[i] + right[i])) > 1e-6f) return EXIT_FAILURE;
        }
        check(cudaFree(device_left));
        check(cudaFree(device_right));
        check(cudaFree(device_out));
        std::printf("correct: elements=%d\n", count);
    }
    return EXIT_SUCCESS;
}
