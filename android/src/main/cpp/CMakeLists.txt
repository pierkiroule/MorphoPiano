cmake_minimum_required(VERSION 3.22)
project(piano)
add_library(piano SHARED piano.cpp)
target_link_libraries(piano aaudio)
